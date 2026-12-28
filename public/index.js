const animalPosts=(window.BMAAnimalPosts||[]).filter(post=>post.status==="approved");
const bookPosts=[].filter(post=>post.status==="approved");
let approvedPostsCache=[];
const getPosts=()=>approvedPostsCache.filter(post=>post.status==="approved");
const getListingLabel=post=>window.BMAPosts?window.BMAPosts.getListingLabel(post):(post.listingStatus||"");
const FAVORITES_KEY="bmaFavorites";
const getFavoriteStorage=()=>JSON.parse(localStorage.getItem(FAVORITES_KEY)||"[]");
const favoriteOwner=()=>window.BMAAuth?.currentUser()?.id||"__guest__";
const getFavorites=()=>{
const stored=getFavoriteStorage();
const raw=Array.isArray(stored)?stored:stored?.[favoriteOwner()];
return Array.isArray(raw)?raw.filter(id=>id!==null&&id!==undefined&&String(id).trim()!==""&&String(id)!=="NaN"):[];
};
function saveFavorites(favorites){
const stored=getFavoriteStorage();
const owner=favoriteOwner();
if(Array.isArray(stored)&&(stored.length>0||owner==="__guest__")){
localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites));
return;
}
const scoped=Array.isArray(stored)?{}:{...stored};
scoped[owner]=favorites;
localStorage.setItem(FAVORITES_KEY,JSON.stringify(scoped));
}
const escapeHtml=value=>String(value||"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));
const safePostImage=value=>{
if(window.BMAPosts?.isSafeImageSrc)return window.BMAPosts.isSafeImageSrc(value)?String(value).trim():"";
if(typeof value!=="string")return"";
const trimmed=value.trim();
if(!trimmed||trimmed==="null"||trimmed==="undefined")return"";
return trimmed.startsWith("data:image/")||/^https?:\/\//i.test(trimmed)?trimmed:"";
};
const categoryLabels={animals:"ცხოველები",books:"წიგნები",help:"სოციალური დახმარება",shelters:"თავშესაფარი",events:"მოვლენები"};
function resolveDisplayAuthorName(profile,post){
const profileName=String(profile?.name||"").trim();
const cachedName=String(post?.authorName||"").trim();
if(profileName&&profileName!=="მომხმარებელი")return profileName;
if(cachedName&&cachedName!=="მომხმარებელი")return cachedName;
return profileName||cachedName||"მომხმარებელი";
}
function getUnifiedPostMedia(post){
if(window.BMAPosts?.getPostMediaItems)return window.BMAPosts.getPostMediaItems(post);
const list=[];
const seen=new Set();
const push=(type,url)=>{
const clean=String(url||"").trim();
if(!clean||seen.has(clean))return;
if(type==="video"?!window.BMAPosts?.isSafeMediaUrl?.(clean):!safePostImage(clean))return;
seen.add(clean);
list.push({type,url:clean});
};
if(Array.isArray(post?.media))post.media.forEach(item=>{if(item&&typeof item==="object")push(String(item.type||"").toLowerCase()==="video"?"video":"image",item.url||item.src)});
(Array.isArray(post?.photos)?post.photos:[]).forEach(url=>push("image",url));
if(post?.photo)push("image",post.photo);
(Array.isArray(post?.videoUrls)?post.videoUrls:[]).forEach(url=>push("video",url));
if(post?.videoUrl)push("video",post.videoUrl);
if(post?.videoId)push("video",post.videoId);
return list;
}
function setFeedCarouselSlide(carousel,nextIndex){
if(!carousel)return;
const slides=Array.from(carousel.querySelectorAll(".feed-media-slide"));
if(slides.length<2)return;
const clamped=((nextIndex%slides.length)+slides.length)%slides.length;
slides.forEach((slide,idx)=>{
const active=idx===clamped;
const video=slide.querySelector("video");
if(!active&&video){
try{video.pause()}catch{}
}
slide.classList.toggle("is-active",active);
slide.hidden=!active;
});
carousel.dataset.activeIndex=String(clamped);
const counter=carousel.querySelector(".post-media-count-badge");
if(counter)counter.textContent=`${clamped+1} / ${slides.length}`;
carousel.querySelectorAll(".feed-media-dot").forEach((dot,idx)=>{
const active=idx===clamped;
dot.classList.toggle("is-active",active);
dot.setAttribute("aria-selected",String(active));
});
}
function renderStatusBadgesHtml(post){
const rawLabel=String(getListingLabel(post)||"").trim();
const meta=window.BMAPosts?.getStatusMeta?window.BMAPosts.getStatusMeta(post):null;
const closed=Boolean(window.BMAPosts?.isPostClosed?.(post));
const isEn=window.bmaLanguage?.()==="en";
const parts=[];
if(rawLabel){
const displayLabel=isEn?(meta?.labelEn||rawLabel):rawLabel;
const badgeClass=meta?.badgeClass||"status-custom";
const icon=meta?.icon||"•";
parts.push(`<span class="status-badge ${escapeHtml(badgeClass)}"><span class="status-badge-icon" aria-hidden="true">${escapeHtml(icon)}</span><span>${escapeHtml(displayLabel)}</span></span>`);
}
if(closed){
parts.push(`<span class="status-badge status-closed"><span class="status-badge-icon" aria-hidden="true">🔒</span><span>${isEn?"Closed / Found":"დახურულია / ნაპოვნია"}</span></span>`);
}
return parts.length?`<div class="post-top-badges">${parts.join("")}</div>`:"";
}
function cardTemplate(post){
const saved=getFavorites().some(id=>String(id)===String(post.id));
const favoriteLabel=saved?"ფავორიტებიდან ამოღება":"ფავორიტებში შენახვა";
const profile=post.authorId?window.BMAAuth?.findUser(post.authorId):null;
const authorAvatar=safePostImage(profile?.profilePicture||profile?.avatar||post.authorAvatar);
const authorName=resolveDisplayAuthorName(profile,post);
const authorLocation=String(profile?.location||post.authorLocation||"").trim();
const authorInner=`${authorAvatar?`<img src="${escapeHtml(authorAvatar)}" alt="">`:`<span class="post-author-fallback">${escapeHtml(window.BMAAuth?.initials(authorName)||"B")}</span>`}<span>${escapeHtml(authorName)}</span>`;
const author=post.authorId?`<a class="post-author" href="profile.html?user=${encodeURIComponent(post.authorId)}">${authorInner}</a>`:`<div class="post-author">${authorInner}</div>`;
const mediaItems=getUnifiedPostMedia(post);
const hasMultipleMedia=mediaItems.length>1;
const slidesHtml=mediaItems.map((item,idx)=>{
const isActive=idx===0;
const slideMedia=item.type==="video"
?`<video class="post-image post-video-media" src="${escapeHtml(item.url)}" controls preload="metadata" playsinline></video>`
:`<img class="post-image" src="${escapeHtml(item.url)}" alt="${escapeHtml(post.title)}" loading="lazy">`;
return`<div class="feed-media-slide${isActive?" is-active":""}" data-slide-index="${idx}" data-media-type="${item.type}"${isActive?"":" hidden"}>${slideMedia}</div>`;
}).join("");
const carouselControls=hasMultipleMedia
?`<button type="button" class="feed-media-prev" aria-label="წინა მედია">‹</button><button type="button" class="feed-media-next" aria-label="შემდეგი მედია">›</button><span class="post-media-count-badge" aria-live="polite">1 / ${mediaItems.length}</span><div class="feed-media-dots" role="tablist" aria-label="მედია ინდიკატორები">${mediaItems.map((item,idx)=>`<button type="button" class="feed-media-dot${idx===0?" is-active":""}${item.type==="video"?" is-video":""}" data-slide-target="${idx}" role="tab" aria-selected="${idx===0?"true":"false"}" aria-label="${idx+1} / ${mediaItems.length}"></button>`).join("")}</div>`
:"";
const mediaHtml=mediaItems.length
?`<div class="post-media-carousel${hasMultipleMedia?" has-multiple":""}" data-active-index="0" data-total-slides="${mediaItems.length}"><div class="feed-media-viewport">${slidesHtml}</div>${carouselControls}</div>`
:"";
const listingLabel=getListingLabel(post);
const statusMeta=window.BMAPosts?.getStatusMeta?window.BMAPosts.getStatusMeta(post):null;
const statusKey=statusMeta?.key||"";
const closed=Boolean(window.BMAPosts?.isPostClosed?.(post));
const categoryLabel=categoryLabels[post.category]||"";
const postPhone=String(post.phone||"").trim();
const postLocation=String(post.formattedAddress||post.location||"").trim();
const latVal=post.lat!=null&&Number.isFinite(Number(post.lat))?String(post.lat):"";
const lngVal=post.lng!=null&&Number.isFinite(Number(post.lng))?String(post.lng):"";
const mapsUrl=window.BMAPosts?.getGoogleMapsUrl?window.BMAPosts.getGoogleMapsUrl(post):"";
const locationRowHtml=postLocation
?`<div class="post-card-location-row"><span class="post-card-address">📍 ${escapeHtml(postLocation)}</span>${mapsUrl?`<a class="post-card-maps-link" href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>`:""}</div>`
:"";
const closedNoticeHtml=closed
?`<div class="post-closed-contact-notice" role="status">🔒 <span>განცხადება დახურულია — კონტაქტი გამორთულია</span></div>`
:"";
const topBadgesHtml=renderStatusBadgesHtml(post);
const activeUser=window.BMAAuth?.currentUser?.();
const ownerUid=String(activeUser?.id||"").trim();
const canDelete=window.BMAAuth?.canDeletePost
?window.BMAAuth.canDeletePost(post)
:Boolean(ownerUid&&(ownerUid===String(post.authorId||"").trim()||ownerUid===String(post.userId||"").trim()));
const deleteBtnHtml=canDelete
?`<button type="button" class="post-delete-button" data-post-id="${escapeHtml(post.id)}" aria-label="განცხადების წაშლა"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l1 2h4v2H4V5h4l1-2zm1 6h2v8h-2V9zm4 0h2v8h-2V9zM6 9h2v10h8V9h2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9z"/></svg><span>წაშლა</span></button>`
:"";
return`<article class="post-card is-clickable ${mediaItems.length?"has-image":""}${closed?" is-closed":""}" data-id="${escapeHtml(post.id)}" data-category="${escapeHtml(post.category)}" data-category-label="${escapeHtml(categoryLabel)}" data-status-key="${escapeHtml(statusKey)}" data-listing-status="${escapeHtml(listingLabel)}" data-is-closed="${closed?"true":"false"}" data-lat="${escapeHtml(latVal)}" data-lng="${escapeHtml(lngVal)}" data-formatted-address="${escapeHtml(postLocation)}" data-phone="${escapeHtml(closed?"":postPhone)}" data-author-id="${escapeHtml(post.authorId||"")}" data-user-id="${escapeHtml(post.userId||"")}" data-author-name="${escapeHtml(authorName)}" data-author-avatar="${escapeHtml(authorAvatar)}" data-author-location="${escapeHtml(authorLocation)}"><div class="post-card-top"><div class="post-card-top-main">${author}${topBadgesHtml}</div><button class="favorite ${saved?"saved":""}" type="button" aria-pressed="${saved}" aria-label="${favoriteLabel}" title="${favoriteLabel}">★</button></div><div class="post-text"><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.description)}</p>${locationRowHtml}${closedNoticeHtml}</div>${mediaHtml}<div class="post-card-actions"><button type="button" class="share-button" data-post-id="${escapeHtml(post.id)}" data-post-title="${escapeHtml(post.title)}" aria-label="გაზიარება"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a3 3 0 1 0-2.83-4H15a3 3 0 0 0 .18 1.01L8.9 8.71a3 3 0 1 0 0 6.58l6.28 3.7A3 3 0 1 0 16 17a3 3 0 0 0-.2.01l-6.25-3.68a3.1 3.1 0 0 0 0-2.66l6.25-3.68A3 3 0 0 0 18 8z"/></svg><span>გაზიარება</span></button>${deleteBtnHtml}<span class="post-hidden-meta" hidden><span class="badge ${escapeHtml(post.badge||"")}">${escapeHtml(listingLabel)}</span><span class="meta-pill">${escapeHtml(post.date||"დღეს")}</span><span class="card-location">📍 ${escapeHtml(postLocation)}</span></span></div></article>`;
}
let favoritesOnly=false;
let activePostCategory="all";
let activePostSearch="";
function updateCategoryChipStates(){
document.querySelectorAll(".category-chip[data-category], .aside-drawer-link[data-category]").forEach(chip=>{
const isActive=(chip.dataset.category||"all")===activePostCategory;
chip.classList.toggle("active",isActive);
chip.setAttribute("aria-pressed",String(isActive));
});
const viewAllBtn=document.querySelector('#latest-posts [data-category="all"]');
if(viewAllBtn){
const isAll=activePostCategory==="all"&&!favoritesOnly&&!activePostSearch.trim();
viewAllBtn.classList.toggle("active",isAll);
viewAllBtn.setAttribute("aria-pressed",String(isAll));
}
}
function renderMiniGrids(){
const animalGrid=document.getElementById("animalGrid");
const bookGrid=document.getElementById("bookGrid");
const helpGrid=document.getElementById("helpGrid");
if(!animalGrid&&!bookGrid&&!helpGrid)return;
const approved=getPosts();
if(animalGrid)animalGrid.innerHTML=[...animalPosts,...approved.filter(post=>post.category==="animals")].slice(0,3).map(cardTemplate).join("");
if(bookGrid)bookGrid.innerHTML=[...bookPosts,...approved.filter(post=>post.category==="books")].slice(0,3).map(cardTemplate).join("");
if(helpGrid)helpGrid.innerHTML=approved.filter(post=>post.category==="help").slice(0,3).map(cardTemplate).join("");
}
function renderNearbyPosts(){
const listEl=document.getElementById("nearbyPostsList");
const labelEl=document.getElementById("nearbyLocationLabel");
if(!listEl)return;
const user=window.BMAAuth?.currentUser?.();
const userLocation=String(user?.location||"").trim();
const approved=getPosts();
const result=window.BMAPosts?.getNearbyPosts
?window.BMAPosts.getNearbyPosts(userLocation,approved,5)
:{matched:false,location:userLocation,posts:approved.slice(0,5)};
if(labelEl){
if(result.matched&&result.location){
labelEl.textContent=`📍 ${result.location}`;
}else if(userLocation){
labelEl.textContent=`📍 ${userLocation} · ბოლო განცხადებები`;
}else{
labelEl.textContent="ბოლო განცხადებები";
}
}
if(!result.posts.length){
listEl.innerHTML=`<p class="nearby-empty">განცხადებები ჯერ არ არის.</p>`;
return;
}
listEl.innerHTML=result.posts.map(post=>{
const mediaItems=getUnifiedPostMedia(post);
const firstImg=mediaItems.find(item=>item.type==="image")?.url||"";
const hasVideo=mediaItems.some(item=>item.type==="video");
const thumbHtml=firstImg
?`<img class="nearby-post-thumb" src="${escapeHtml(firstImg)}" alt="">`
:`<span class="nearby-post-thumb nearby-post-thumb-fallback" aria-hidden="true">${hasVideo?"▶":"BMA"}</span>`;
return`<button type="button" class="nearby-post-item" data-nearby-post-id="${escapeHtml(post.id)}">${thumbHtml}<span class="nearby-post-meta"><strong>${escapeHtml(post.title)}</strong><small>📍 ${escapeHtml(post.location||"")}</small></span></button>`;
}).join("");
}
function renderPosts(filter="all",search=""){
activePostCategory=filter;
activePostSearch=search;
let posts=getPosts();
const term=search.trim().toLocaleLowerCase();
if(favoritesOnly||term)posts=[...posts,...animalPosts,...bookPosts];
if(favoritesOnly){
const favorites=new Set(getFavorites().map(String));
posts=posts.filter(post=>favorites.has(String(post.id)));
}
if(filter!=="all")posts=posts.filter(post=>post.category===filter);
if(term){
const categoryNames={animals:"ცხოველები",books:"წიგნები",help:"სოციალური დახმარება",shelters:"თავშესაფრები თავშესაფარი",events:"მოვლენები"};
posts=posts.filter(post=>[post.title,post.description,post.location,post.formattedAddress,categoryNames[post.category]||post.category,getListingLabel(post)].join(" ").toLocaleLowerCase().includes(term));
}
const emptyFavorites=favoritesOnly&&!term&&getFavorites().length===0;
const visiblePosts=posts;
document.getElementById("postGrid").innerHTML=visiblePosts.length?visiblePosts.map(cardTemplate).join(""):`<div class="mini-card post-grid-empty" style="grid-column:1/-1"><h3>${emptyFavorites?"ფავორიტები ჯერ არ გაქვთ":"შედეგი ვერ მოიძებნა"}</h3><p>${emptyFavorites?"დააჭირეთ ვარსკვლავს განცხადებაზე მის შესანახად.":"შეცვალეთ ძიების კრიტერიუმები."}</p></div>`;
updateCategoryChipStates();
renderMiniGrids();
renderNearbyPosts();
window.applyBmaLanguage?.();
document.dispatchEvent(new CustomEvent("bma:postsrendered"));
}
async function loadApprovedPosts(){
try{
approvedPostsCache=await window.BMAPosts.getApprovedPosts();
}catch(error){
console.error("Failed to fetch approved posts:",error);
}
renderPosts(activePostCategory,activePostSearch);
}
function showToast(message,duration=2600){const toast=document.getElementById("toast");toast.textContent=message;window.applyBmaLanguage?.();toast.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),duration)}
const modalCloseStates=new WeakMap();
function showModal(modal){
const closeState=modalCloseStates.get(modal);
if(closeState){
clearTimeout(closeState.timer);
modalCloseStates.delete(modal);
modal.classList.remove("is-closing");
closeState.resolve();
}
modal.hidden=false;
document.body.style.overflow="hidden";
}
let activeMapPicker=null;
let editingPostRef=null;
const editPostIdInput=document.getElementById("editPostId");
const postLatInput=document.getElementById("postLatInput");
const postLngInput=document.getElementById("postLngInput");
const postFormattedAddressInput=document.getElementById("postFormattedAddressInput");
const postLocationInput=document.getElementById("postLocationInput");
const postMapPickerHost=document.getElementById("postMapPickerHost");
const postModalTitleEl=document.getElementById("postModalTitle");
const postFormRulesEl=document.getElementById("postFormRules");
const postMediaFieldsGroup=document.getElementById("postMediaFieldsGroup");
const postSubmitButtonEl=document.getElementById("postSubmitButton");

function setPostModalMode(mode="create",post=null){
const isEdit=mode==="edit"&&post?.id;
editingPostRef=isEdit?post:null;
if(editPostIdInput)editPostIdInput.value=isEdit?String(post.id):"";
if(postModalTitleEl)postModalTitleEl.textContent=isEdit?"განცხადების რედაქტირება":"ახალი განცხადება";
if(postFormRulesEl){
postFormRulesEl.textContent=isEdit
?"შეცვალეთ განცხადების სტატუსი, მისამართი ან დეტალები."
:"შეავსეთ ყველა სავალდებულო ველი და ატვირთეთ მინიმუმ 1 ფოტო (1–5) ან 1 ვიდეო.";
}
if(postMediaFieldsGroup)postMediaFieldsGroup.hidden=Boolean(isEdit);
if(postSubmitButtonEl)postSubmitButtonEl.textContent=isEdit?"ცვლილებების შენახვა":"გამოქვეყნება";
window.applyBmaLanguage?.();
}

function destroyActiveMapPicker(){
if(activeMapPicker?.destroy){
try{activeMapPicker.destroy()}catch{}
}
activeMapPicker=null;
}

async function ensureMapPickerMounted(initial={}){
if(!postMapPickerHost||!window.BMAMaps?.mountLocationPicker)return;
destroyActiveMapPicker();
activeMapPicker=await window.BMAMaps.mountLocationPicker(postMapPickerHost,{
locationInput:postLocationInput,
initialLat:initial.lat??(postLatInput?.value||null),
initialLng:initial.lng??(postLngInput?.value||null),
initialAddress:initial.formattedAddress||postLocationInput?.value||"",
onChange:({lat,lng,formattedAddress})=>{
if(postLatInput)postLatInput.value=lat!=null?String(lat):"";
if(postLngInput)postLngInput.value=lng!=null?String(lng):"";
if(postFormattedAddressInput)postFormattedAddressInput.value=String(formattedAddress||"");
}
});
window.setTimeout(()=>activeMapPicker?.resize?.(),180);
}

function openModal(id){
if(id==="postModal"&&!window.BMAAuth.currentUser()){
const category=document.querySelector('#postForm [name="category"]').value;
localStorage.setItem("bmaPendingPost",category||"new");
resetAuthFeedback();
setAuthView("login");
showModal(document.getElementById("authModal"));
return;
}
if(id==="postModal"){
setPostModalMode("create");
if(postLatInput)postLatInput.value="";
if(postLngInput)postLngInput.value="";
if(postFormattedAddressInput)postFormattedAddressInput.value="";
if(postLocationInput)delete postLocationInput.dataset.gmpSynced;
updatePostStatuses();
showModal(document.getElementById(id));
ensureMapPickerMounted({});
return;
}
if(id==="authModal"){
resetAuthFeedback();
setAuthView("login");
}
showModal(document.getElementById(id));
}

function mapLegacyStatusForCategory(category,rawStatus){
const clean=String(rawStatus||"").trim();
if(!clean)return"";
const allowed=statusesByCategory[category]||[];
if(allowed.includes(clean))return clean;
const legacyMap={
"დაიკარგა":"დაკარგული",
"ნაპოვნია":"ნაპოვნი",
"ვჩუქნი":category==="books"?"გაიცემა":"ჩუქდება",
"ვეძებ სახლს":category==="books"?"გაიცემა":"ჩუქდება",
"სასწრაფო":"დახმარება სჭირდება",
"თავშესაფრის ვიზიტი":"თავშესაფარში ვიზიტი"
};
const mapped=legacyMap[clean]||"";
return allowed.includes(mapped)?mapped:clean;
}

window.BMAOpenEditPostModal=async post=>{
if(!post||!post.id)return;
const user=window.BMAAuth?.currentUser?.();
if(!user){
openModal("authModal");
return;
}
const form=document.getElementById("postForm");
if(!form)return;
formError.textContent="";
setPhoneValidationError("");
form.elements.title.value=post.title||"";
const targetCategory=post.category||"animals";
form.elements.category.value=targetCategory;
const rawStatus=window.BMAPosts?.getListingLabel?window.BMAPosts.getListingLabel(post):(post.listingStatus||"");
const desiredStatus=mapLegacyStatusForCategory(targetCategory,rawStatus);
updatePostStatuses(desiredStatus);
if(desiredStatus){
const hasOpt=Array.from(postStatusSelect.options).some(opt=>opt.value===desiredStatus);
if(!hasOpt)postStatusSelect.add(new Option(desiredStatus,desiredStatus));
postStatusSelect.value=desiredStatus;
}
form.elements.location.value=post.formattedAddress||post.location||"";
if(postLocationInput)delete postLocationInput.dataset.gmpSynced;
if(postLatInput)postLatInput.value=post.lat!=null?String(post.lat):"";
if(postLngInput)postLngInput.value=post.lng!=null?String(post.lng):"";
if(postFormattedAddressInput)postFormattedAddressInput.value=post.formattedAddress||post.location||"";
const digits=extractLocalPhoneDigits(post.phone||"");
if(phoneInput)phoneInput.value=digits;
form.elements.description.value=window.BMAPosts?.stripClosedMarker?window.BMAPosts.stripClosedMarker(post.description||""):(post.description||"");
setPostModalMode("edit",post);
showModal(document.getElementById("postModal"));
await ensureMapPickerMounted({
lat:post.lat,
lng:post.lng,
formattedAddress:post.formattedAddress||post.location||""
});
};

function closeModal(modal){
if(modal.hidden)return Promise.resolve();
const existingClose=modalCloseStates.get(modal);
if(existingClose)return existingClose.promise;
if(modal.id==="postModal"){
destroyActiveMapPicker();
setPostModalMode("create");
}
modal.classList.add("is-closing");
let resolveClose;
const promise=new Promise(resolve=>{resolveClose=resolve});
const timer=setTimeout(()=>{
modal.hidden=true;
modal.classList.remove("is-closing");
document.body.style.overflow="";
modalCloseStates.delete(modal);
resolveClose();
},window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180);
modalCloseStates.set(modal,{timer,promise,resolve:resolveClose});
return promise;
}
async function compressUploadedImage(file){
if(!file)throw new Error("აირჩიეთ ფოტო დასამატებლად.");
if(!file.type.startsWith("image/"))throw new Error("ატვირთეთ სურათის ფაილი.");
if(file.size>25*1024*1024)throw new Error("ფოტოს ზომა 25 მბ-ს არ უნდა აღემატებოდეს.");
const imageUrl=URL.createObjectURL(file);
const image=await new Promise((resolve,reject)=>{
const loadedImage=new Image();
loadedImage.onload=()=>{URL.revokeObjectURL(imageUrl);resolve(loadedImage)};
loadedImage.onerror=()=>{URL.revokeObjectURL(imageUrl);reject(new Error("ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ სხვა სურათი."))};
loadedImage.src=imageUrl;
});
const scale=Math.min(1,1280/Math.max(image.naturalWidth,image.naturalHeight));
const canvas=document.createElement("canvas");
canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
const context=canvas.getContext("2d");
if(!context)throw new Error("ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ სხვა სურათი.");
context.fillStyle="#fff";
context.fillRect(0,0,canvas.width,canvas.height);
context.drawImage(image,0,0,canvas.width,canvas.height);
try{return canvas.toDataURL("image/jpeg",.82)}
catch(error){throw new Error("ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ სხვა სურათი.")}
}
let previewObjectUrls=[];
let selectedPhotoFiles=[];
let selectedVideoFiles=[];
const getMediaFileKey=file=>`${file.name}::${file.size}::${file.lastModified}`;
const photoInput=document.querySelector('#postForm [name="photos"]');
const videoInput=document.querySelector('#postForm [name="video"]');
const phoneInput=document.getElementById("postPhoneInput");
const phoneGroup=document.getElementById("postPhoneGroup");
const phoneError=document.getElementById("phoneError");
const imagePreview=document.getElementById("imagePreview");
const mediaPreviewList=document.getElementById("mediaPreviewList");
const formError=document.getElementById("formError");
function extractLocalPhoneDigits(raw){
let digits=String(raw||"").replace(/\D/g,"");
if(digits.startsWith("995")&&digits.length>9){
digits=digits.slice(3);
}
return digits;
}
function setPhoneValidationError(message=""){
if(!phoneInput||!phoneGroup||!phoneError)return;
const hasError=Boolean(message);
phoneGroup.classList.toggle("is-invalid",hasError);
phoneInput.setAttribute("aria-invalid",hasError?"true":"false");
phoneError.textContent=message;
phoneError.hidden=!hasError;
if(hasError)window.applyBmaLanguage?.();
}
function validateGeorgianPhoneField(){
if(!phoneInput)return "";
const digits=extractLocalPhoneDigits(phoneInput.value);
phoneInput.value=digits;
if(digits.length<9){
setPhoneValidationError("ტელეფონის ნომერი უნდა შეიცავდეს მინიმუმ 9 ციფრს (+995-ის გარეშე).");
return "";
}
setPhoneValidationError("");
return `+995${digits}`;
}
if(phoneInput){
phoneInput.addEventListener("input",()=>{
const digits=extractLocalPhoneDigits(phoneInput.value);
if(phoneInput.value!==digits)phoneInput.value=digits;
if(digits.length>=9)setPhoneValidationError("");
});
phoneInput.addEventListener("blur",()=>{
if(phoneInput.value.trim().length>0){
validateGeorgianPhoneField();
}
});
}
const postCategorySelect=document.querySelector('#postForm [name="category"]');
const postStatusSelect=document.querySelector('#postForm [name="status"]');
const photoFieldLabel=document.getElementById("photoFieldLabel");
const photoRequiredMark=document.getElementById("photoRequiredMark");
const photoHelp=document.getElementById("photoHelp");
const statusesByCategory=window.BMAPosts?.CATEGORY_STATUSES||{
animals:["დაკარგული","ნაპოვნი","ჩუქდება","დახმარება სჭირდება"],
books:["გაიცემა"],
help:["დახმარება სჭირდება","მატერიალური დახმარება"],
shelters:["ბავშვების სახლი","მოხუცთა სახლი","ცხოველთა სახლი"],
events:["თავშესაფარში ვიზიტი","სხვა"]
};
function updatePostStatuses(preferredValue=""){
const selectedCategory=postCategorySelect.value;
const allowed=statusesByCategory[selectedCategory]||[];
const candidate=typeof preferredValue==="string"&&preferredValue?preferredValue:postStatusSelect.value;
const nextValue=allowed.length===1
?allowed[0]
:(allowed.includes(candidate)?candidate:"");
const options=[];
if(allowed.length!==1){
const placeholderOption=new Option("აირჩიეთ სტატუსი","",false,!nextValue);
placeholderOption.disabled=true;
options.push(placeholderOption);
}
allowed.forEach(statusValue=>{
options.push(new Option(statusValue,statusValue,false,statusValue===nextValue));
});
postStatusSelect.replaceChildren(...options);
postStatusSelect.disabled=allowed.length===0;
postStatusSelect.value=nextValue;
photoInput.required=false;
photoRequiredMark.hidden=true;
photoFieldLabel.textContent="ატვირთეთ ფოტოები";
photoHelp.textContent="აირჩიეთ 1–5 ფოტო (JPEG, PNG, WebP · მაქს. 5 MB თითო, სულ 20 MB). შეგიძლიათ დაამატოთ ეტაპობრივად.";
window.applyBmaLanguage?.();
}
postCategorySelect.addEventListener("change",()=>updatePostStatuses());
updatePostStatuses();
function getVideoMimeType(file){
if(window.BMAPosts?.resolveMediaMimeType)return window.BMAPosts.resolveMediaMimeType(file,"video");
if(file?.type&&["video/mp4","video/webm","video/quicktime"].includes(file.type.toLowerCase()))return file.type.toLowerCase();
const types={mp4:"video/mp4",m4v:"video/mp4",webm:"video/webm",mov:"video/quicktime"};
return types[String(file?.name||"").split(".").pop().toLowerCase()]||"";
}
function clearMediaPreview(){
previewObjectUrls.forEach(url=>URL.revokeObjectURL(url));
previewObjectUrls=[];
mediaPreviewList.replaceChildren();
imagePreview.hidden=true;
}
function clearMediaState(){
selectedPhotoFiles=[];
selectedVideoFiles=[];
photoInput.value="";
videoInput.value="";
clearMediaPreview();
}
function createPreviewRemoveButton(label,onRemove){
const removeBtn=document.createElement("button");
removeBtn.type="button";
removeBtn.className="media-preview-remove";
removeBtn.setAttribute("aria-label",label);
removeBtn.title=label;
removeBtn.textContent="×";
removeBtn.addEventListener("click",onRemove);
return removeBtn;
}
function renderMediaPreview(){
clearMediaPreview();
selectedPhotoFiles.forEach((file,index)=>{
const item=document.createElement("div");
item.className="media-preview-item";
const previewUrl=URL.createObjectURL(file);
previewObjectUrls.push(previewUrl);
const image=document.createElement("img");
image.src=previewUrl;
image.alt=file.name;
item.appendChild(image);
item.appendChild(createPreviewRemoveButton("ფოტოს წაშლა",()=>{
selectedPhotoFiles.splice(index,1);
formError.textContent="";
renderMediaPreview();
}));
const name=document.createElement("span");
name.textContent=file.name;
item.appendChild(name);
mediaPreviewList.appendChild(item);
});
selectedVideoFiles.forEach((file,index)=>{
const item=document.createElement("div");
item.className="media-preview-item";
const previewUrl=URL.createObjectURL(file);
previewObjectUrls.push(previewUrl);
const video=document.createElement("video");
video.src=previewUrl;
video.controls=true;
video.muted=true;
video.preload="metadata";
video.setAttribute("aria-label",file.name);
item.appendChild(video);
item.appendChild(createPreviewRemoveButton("ვიდეოს წაშლა",()=>{
selectedVideoFiles.splice(index,1);
formError.textContent="";
renderMediaPreview();
}));
const name=document.createElement("span");
name.textContent=file.name;
item.appendChild(name);
mediaPreviewList.appendChild(item);
});
imagePreview.hidden=selectedPhotoFiles.length===0&&selectedVideoFiles.length===0;
window.applyBmaLanguage?.();
}
photoInput.addEventListener("change",()=>{
const incomingFiles=Array.from(photoInput.files||[]);
photoInput.value="";
if(!incomingFiles.length)return;
formError.textContent="";
const existingKeys=new Set(selectedPhotoFiles.map(getMediaFileKey));
const uniqueIncoming=incomingFiles.filter(file=>{
const key=getMediaFileKey(file);
if(existingKeys.has(key))return false;
existingKeys.add(key);
return true;
});
if(!uniqueIncoming.length){
renderMediaPreview();
return;
}
const candidatePhotos=[...selectedPhotoFiles,...uniqueIncoming];
const maxImages=window.BMAPosts?.MEDIA_LIMITS?.maxImages||5;
if(candidatePhotos.length>maxImages){
setPostFormError(`მაქსიმუმ ${maxImages} ფოტოს ატვირთვა შეგიძლიათ (უკვე არჩეულია ${selectedPhotoFiles.length}, კიდევ ${uniqueIncoming.length} ვერ დაემატება).`);
renderMediaPreview();
return;
}
try{
window.BMAPosts.validateImageFiles(candidatePhotos);
selectedPhotoFiles=candidatePhotos;
}catch(error){
setPostFormError(error instanceof Error?error.message:"ატვირთული ფოტოები არასწორია.");
}
renderMediaPreview();
});
videoInput.addEventListener("change",()=>{
const incomingFiles=Array.from(videoInput.files||[]);
videoInput.value="";
if(!incomingFiles.length)return;
formError.textContent="";
const existingKeys=new Set(selectedVideoFiles.map(getMediaFileKey));
const uniqueIncoming=incomingFiles.filter(file=>{
const key=getMediaFileKey(file);
if(existingKeys.has(key))return false;
existingKeys.add(key);
return true;
});
if(!uniqueIncoming.length){
renderMediaPreview();
return;
}
const candidateVideos=[...selectedVideoFiles,...uniqueIncoming];
const maxVideos=window.BMAPosts?.MEDIA_LIMITS?.maxVideos||3;
if(candidateVideos.length>maxVideos){
setPostFormError(`მაქსიმუმ ${maxVideos} ვიდეოს ატვირთვა შეგიძლიათ (უკვე არჩეულია ${selectedVideoFiles.length}, კიდევ ${uniqueIncoming.length} ვერ დაემატება).`);
renderMediaPreview();
return;
}
try{
if(window.BMAPosts?.validateVideoFiles)window.BMAPosts.validateVideoFiles(candidateVideos);
else candidateVideos.forEach(file=>window.BMAPosts.validateVideoFile(file));
selectedVideoFiles=candidateVideos;
}catch(error){
setPostFormError(error instanceof Error?error.message:"აირჩიეთ სწორი ვიდეო ფაილი (MP4, WebM ან MOV, მაქს. 50 MB).");
}
renderMediaPreview();
});
loadApprovedPosts();

document.querySelectorAll("[data-open]").forEach(button=>button.addEventListener("click",()=>openModal(button.dataset.open==="post"?"postModal":"authModal")));
const createPostParams=new URLSearchParams(window.location.search);
if(createPostParams.get("createPost")==="1"){
const category=createPostParams.get("category");
const categorySelect=document.querySelector('#postForm [name="category"]');
if(Array.from(categorySelect.options).some(option=>option.value===category))categorySelect.value=category;
updatePostStatuses();
if(window.BMAAuth.currentUser())openModal("postModal");
else{localStorage.setItem("bmaPendingPost",categorySelect.value||"new");openModal("authModal")}
window.history.replaceState(null,"",window.location.pathname);
}else if(createPostParams.get("auth")==="1"){
openModal("authModal");
window.history.replaceState(null,"",window.location.pathname);
}else if(createPostParams.get("accountDeleted")==="1"){
const deletedMessage=createPostParams.get("lang")==="en"
?"Your account has been permanently deleted."
:"თქვენი ანგარიში სამუდამოდ წაიშალა.";
showToast(deletedMessage,4500);
window.history.replaceState(null,"",window.location.pathname);
}
document.querySelectorAll("[data-auth-tab]").forEach(tab=>tab.addEventListener("click",()=>{
const mode=tab.dataset.authTab==="register"?"register":"login";
resetAuthFeedback();
setAuthView(mode);
}));
document.querySelectorAll(".modal-backdrop").forEach(backdrop=>{backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeModal(backdrop)});backdrop.querySelector(".modal-close").addEventListener("click",()=>closeModal(backdrop))});
const categoryPages={
animals:"animals.html",
books:"books.html",
help:"help.html",
shelters:"shelters.html",
events:"events.html"
};
const favoritesToggle=document.getElementById("favoritesToggle");
document.querySelectorAll("[data-category]").forEach(button=>button.addEventListener("click",()=>{
const requested=button.dataset.category||"all";
if(button.classList.contains("category-chip")&&categoryPages[requested]){
window.location.href=categoryPages[requested];
return;
}
if(requested==="all"){
favoritesOnly=false;
if(favoritesToggle){
favoritesToggle.classList.remove("active");
favoritesToggle.setAttribute("aria-pressed","false");
}
if(searchInput)searchInput.value="";
if(searchPanel&&!searchPanel.hidden)closeSearch();
renderPosts("all","");
loadApprovedPosts();
document.getElementById("latest-posts")?.scrollIntoView({behavior:"smooth"});
return;
}
const nextCategory=activePostCategory===requested?"all":requested;
renderPosts(nextCategory,activePostSearch);
document.getElementById("latest-posts")?.scrollIntoView({behavior:"smooth"});
}));
favoritesToggle?.addEventListener("click",()=>{
favoritesOnly=!favoritesOnly;
favoritesToggle.classList.toggle("active",favoritesOnly);
favoritesToggle.setAttribute("aria-pressed",String(favoritesOnly));
renderPosts(activePostCategory,activePostSearch);
});
document.addEventListener("bma:authchange",()=>renderPosts(activePostCategory,activePostSearch));

function setPostFormError(message=""){
formError.textContent=message;
window.applyBmaLanguage?.();
}
document.getElementById("home").addEventListener("click",event=>{
const prevSlideBtn=event.target.closest(".feed-media-prev");
if(prevSlideBtn){
event.preventDefault();
event.stopPropagation();
const carousel=prevSlideBtn.closest(".post-media-carousel");
const current=Number(carousel?.dataset.activeIndex||0);
setFeedCarouselSlide(carousel,current-1);
return;
}
const nextSlideBtn=event.target.closest(".feed-media-next");
if(nextSlideBtn){
event.preventDefault();
event.stopPropagation();
const carousel=nextSlideBtn.closest(".post-media-carousel");
const current=Number(carousel?.dataset.activeIndex||0);
setFeedCarouselSlide(carousel,current+1);
return;
}
const dotBtn=event.target.closest(".feed-media-dot");
if(dotBtn){
event.preventDefault();
event.stopPropagation();
const carousel=dotBtn.closest(".post-media-carousel");
const target=Number(dotBtn.dataset.slideTarget||0);
setFeedCarouselSlide(carousel,target);
return;
}
const favorite=event.target.closest("#postGrid .favorite");
if(favorite){
const card=favorite.closest(".post-card");
const id=String(card?.dataset.id||"").trim();
if(!id)return;
const favorites=getFavorites();
const exists=favorites.some(item=>String(item)===id);
const next=exists?favorites.filter(item=>String(item)!==id):[...favorites,id];
try{saveFavorites(next)}
catch(error){showToast("ფავორიტის შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");return}
showToast(exists?"ფავორიტებიდან ამოღებულია":"შენახულია ფავორიტებში");
if(favoritesOnly&&exists)renderPosts(activePostCategory,activePostSearch);
else{
favorite.classList.toggle("saved",!exists);
const label=exists?"ფავორიტებში შენახვა":"ფავორიტებიდან ამოღება";
favorite.setAttribute("aria-pressed",String(!exists));
favorite.setAttribute("aria-label",label);
favorite.title=label;
}
return;
}
const shareBtn=event.target.closest(".share-button");
if(shareBtn){
event.preventDefault();
event.stopPropagation();
const postId=shareBtn.dataset.postId||shareBtn.closest(".post-card")?.dataset.id||"";
const postTitle=shareBtn.dataset.postTitle||shareBtn.closest(".post-card")?.querySelector("h3")?.textContent||"";
if(window.BMASharePost&&postId)window.BMASharePost(postId,postTitle);
return;
}
const deleteBtn=event.target.closest(".post-delete-button");
if(deleteBtn){
event.preventDefault();
event.stopPropagation();
const postId=String(deleteBtn.dataset.postId||deleteBtn.closest(".post-card")?.dataset.id||"").trim();
if(!postId||deleteBtn.disabled)return;
(async()=>{
const isEnglish=window.bmaLanguage?.()==="en";
const confirmMessage=isEnglish
?"Delete this post permanently? This action cannot be undone."
:"დარწმუნებული ხართ, რომ გსურთ განცხადების სამუდამოდ წაშლა? ამ მოქმედების გაუქმება შეუძლებელია.";
const confirmed=window.BMAConfirm
?await window.BMAConfirm(confirmMessage,{
title:isEnglish?"Delete post":"განცხადების წაშლა",
confirmLabel:isEnglish?"Delete":"წაშლა",
cancelLabel:isEnglish?"Cancel":"გაუქმება"
})
:false;
if(!confirmed)return;
const targetPost=approvedPostsCache.find(p=>String(p.id)===postId)||null;
const labelEl=deleteBtn.querySelector("span");
const originalLabel=labelEl?labelEl.textContent:deleteBtn.textContent;
deleteBtn.disabled=true;
deleteBtn.classList.add("is-deleting");
if(labelEl)labelEl.textContent=isEnglish?"Deleting...":"იშლება...";
else deleteBtn.textContent=isEnglish?"Deleting...":"იშლება...";
try{
await window.BMAAuth.deletePost(postId,targetPost);
approvedPostsCache=approvedPostsCache.filter(p=>String(p.id)!==postId);
renderPosts(activePostCategory,activePostSearch);
showToast("განცხადება სამუდამოდ წაიშალა.");
}catch(error){
console.error("[BMA Feed Delete Failed]",{postId,message:error?.message});
deleteBtn.disabled=false;
deleteBtn.classList.remove("is-deleting");
if(labelEl)labelEl.textContent=originalLabel;
else deleteBtn.textContent=originalLabel;
window.applyBmaLanguage?.();
showToast(error?.message||"განცხადების წაშლა ვერ მოხერხდა. სცადეთ ხელახლა.",4500);
}
})();
return;
}
const nearbyItem=event.target.closest(".nearby-post-item");
if(nearbyItem){
const postId=nearbyItem.dataset.nearbyPostId;
if(postId){
const postObj=getPosts().find(p=>String(p.id)===String(postId));
if(window.BMAOpenPostDetail)window.BMAOpenPostDetail(postId,postObj);
else window.location.href=`index.html?post=${encodeURIComponent(postId)}`;
}
return;
}
const contact=event.target.closest(".call-button");
if(contact){
const card=contact.closest(".post-card, .mini-card");
if(!card?.dataset.authorId)showToast("საკონტაქტო ინფორმაცია");
else{
try{window.BMAAuth.startConversation(card.dataset.authorId)}
catch(error){showToast(error.message||"საუბრის გახსნა ვერ მოხერხდა.")}
}
}
});
document.getElementById("postForm").addEventListener("submit",async event=>{
event.preventDefault();
const form=event.currentTarget;
const data=new FormData(form);
const editId=String(data.get("editPostId")||"").trim();
const isEdit=Boolean(editId);
const category=String(data.get("category")||"").trim();
const status=String(data.get("status")||"").trim();
const title=String(data.get("title")||"").trim();
const location=String(data.get("location")||"").trim();
const description=String(data.get("description")||"").trim();
const rawLat=String(data.get("lat")||"").trim();
const rawLng=String(data.get("lng")||"").trim();
const coords=window.BMAPosts?.normalizeCoords?window.BMAPosts.normalizeCoords(rawLat,rawLng):null;
const formattedAddress=String(data.get("formattedAddress")||location).trim();
const photoFiles=[...selectedPhotoFiles];
const videoFiles=[...selectedVideoFiles];
if(!category||!status||!title||!location||!description){
setPostFormError("შეავსეთ სავალდებულო ველები");
return;
}
const normalizedPhone=validateGeorgianPhoneField();
if(!normalizedPhone){
setPostFormError("ტელეფონის ნომერი უნდა შეიცავდეს მინიმუმ 9 ციფრს (+995-ის გარეშე).");
phoneInput?.focus();
return;
}
if(!isEdit){
try{
window.BMAPosts.validatePostMedia({photos:photoFiles,videos:videoFiles});
}catch(error){
setPostFormError(error instanceof Error?error.message:"ატვირთეთ მინიმუმ 1 ფოტო ან 1 ვიდეო.");
return;
}
}
const author=window.BMAAuth.currentUser();
const accessToken=window.BMAAuth.getAccessToken?await window.BMAAuth.getAccessToken():"";
if(!author||!accessToken){
await closeModal(document.getElementById("postModal"));
localStorage.setItem("bmaPendingPost",category||"new");
openModal("authModal");
return;
}
const submitButton=form.querySelector('[type="submit"]');
const originalSubmitLabel=submitButton.textContent;
formError.textContent="";
submitButton.disabled=true;
submitButton.textContent="იტვირთება...";

if(isEdit){
try{
await window.BMAPosts.updatePost(editId,{
category,
listingStatus:status,
title,
location,
formattedAddress,
lat:coords?coords.lat:null,
lng:coords?coords.lng:null,
description,
phone:normalizedPhone
},{
preserveClosedMarker:Boolean(editingPostRef?.isClosed),
rawDescription:editingPostRef?.rawDescription||""
});
setPhoneValidationError("");
await closeModal(document.getElementById("postModal"));
form.reset();
updatePostStatuses();
await loadApprovedPosts();
showToast("განცხადება წარმატებით განახლდა.");
}catch(error){
setPostFormError(error instanceof Error?error.message:"განცხადების განახლება ვერ მოხერხდა.");
}finally{
submitButton.disabled=false;
submitButton.textContent=originalSubmitLabel;
window.applyBmaLanguage?.();
}
return;
}

let uploadedPaths=[];
let postSaved=false;
try{
const uploadedMedia=await window.BMAPosts.uploadPostMedia({photos:photoFiles,videos:videoFiles});
uploadedPaths=uploadedMedia.uploadedPaths||[];
if((uploadedMedia.photos?.length||0)!==photoFiles.length||(uploadedMedia.videoUrls?.length||0)!==videoFiles.length||!(uploadedMedia.media?.length)){
throw new Error("ყველა არჩეული ფაილის ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.");
}
try{
await window.BMAPosts.submitPost({
category,
listingStatus:status,
title,
location,
formattedAddress,
lat:coords?coords.lat:null,
lng:coords?coords.lng:null,
description,
phone:normalizedPhone,
photo:uploadedMedia.photo,
photos:uploadedMedia.photos,
...(uploadedMedia.videoUrl?{videoId:uploadedMedia.videoUrl,videoUrl:uploadedMedia.videoUrl}:{}),
...(uploadedMedia.videoUrls?.length?{videoUrls:uploadedMedia.videoUrls}:{}),
media:uploadedMedia.media,
date:"დღეს",
badge:category==="books"?"blue":category==="help"?"orange":""
});
postSaved=true;
}
catch(error){
if(uploadedPaths.length){
await window.BMAPosts.deleteMediaObjects(uploadedPaths);
uploadedPaths=[];
}
setPostFormError(error instanceof Error?error.message:"განცხადების შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.");
return;
}
clearMediaState();
setPhoneValidationError("");
await closeModal(document.getElementById("postModal"));
form.reset();
updatePostStatuses();
await loadApprovedPosts();
showToast("თქვენი პოსტი გაიგზავნა და მოდერატორის დადასტურების შემდეგ გამოქვეყნდება.",4500);
}catch(error){
if(uploadedPaths.length&&!postSaved){
await window.BMAPosts.deleteMediaObjects(uploadedPaths);
}
setPostFormError(error instanceof Error?error.message:"ფაილის ატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.");
}finally{
submitButton.disabled=false;
submitButton.textContent=originalSubmitLabel;
window.applyBmaLanguage?.();
}
});
async function finishAuthentication(){
await closeModal(document.getElementById("authModal"));
showToast("შესვლა წარმატებით შესრულდა");
const pendingPost=localStorage.getItem("bmaPendingPost");
if(pendingPost!==null){
localStorage.removeItem("bmaPendingPost");
const select=document.querySelector('#postForm [name="category"]');
if(Array.from(select.options).some(option=>option.value===pendingPost))select.value=pendingPost;
updatePostStatuses();
openModal("postModal");
return;
}
const next=localStorage.getItem("bmaAfterLoginUrl");
if(next){
localStorage.removeItem("bmaAfterLoginUrl");
if(next!=="index.html"&&next!==window.location.pathname.split("/").pop())window.location.href=next;
}
}
const loginFormEl=document.getElementById("loginForm");
const registerFormEl=document.getElementById("registerForm");
const forgotPasswordFormEl=document.getElementById("forgotPasswordForm");
const resetPasswordFormEl=document.getElementById("resetPasswordForm");
const authTabsContainer=document.querySelector("#authModal .auth-tabs");
const authInputState={
login:{email:"",password:""},
register:{name:"",email:"",location:"",password:""},
forgot:{email:""}
};
let recoveryAccessToken="";
let existingAccountEmail="";

function syncAuthFormValues(form,bucket){
if(!form)return;
Object.keys(bucket).forEach(key=>{
const field=form.elements[key];
if(field&&typeof field.value==="string"){
bucket[key]=field.value;
}
});
}
function bindAuthAutofillSync(form,bucket){
if(!form)return;
const sync=()=>syncAuthFormValues(form,bucket);
["input","change"].forEach(evtName=>{
form.addEventListener(evtName,event=>{
sync();
const fieldName=event.target?.name;
if(fieldName==="password"||fieldName==="email"||fieldName==="confirmPassword"){
const error=document.getElementById("authError");
if(error?.textContent)error.textContent="";
if(fieldName==="email"&&form===registerFormEl){
hideExistingAccountNotice();
}
}
});
});
form.addEventListener("animationstart",event=>{
if(event.animationName==="bmaAutofillStart"){
sync();
window.requestAnimationFrame(sync);
}
});
}
bindAuthAutofillSync(loginFormEl,authInputState.login);
bindAuthAutofillSync(registerFormEl,authInputState.register);
bindAuthAutofillSync(forgotPasswordFormEl,authInputState.forgot);

const authVerificationNotice=document.getElementById("authVerificationNotice");
const authVerificationText=document.getElementById("authVerificationText");
const authResendButton=document.getElementById("authResendButton");
const authVerificationLoginButton=document.getElementById("authVerificationLoginButton");
const authResendStatus=document.getElementById("authResendStatus");
const authExistingNotice=document.getElementById("authExistingNotice");
const authExistingText=document.getElementById("authExistingText");
const authGoToLoginButton=document.getElementById("authGoToLoginButton");
const authGoToResetButton=document.getElementById("authGoToResetButton");
const forgotPasswordButton=document.getElementById("forgotPasswordButton");
const forgotBackButton=document.getElementById("forgotBackButton");
const forgotStatus=document.getElementById("forgotStatus");
const resetBackButton=document.getElementById("resetBackButton");
const registerHelperNotice=document.getElementById("registerHelperNotice");
let pendingVerificationEmail="";
let resendCooldownTimer=null;
let resendCooldownUntil=0;

function resetAuthFeedback(){
const error=document.getElementById("authError");
if(error)error.textContent="";
hideExistingAccountNotice();
hideVerificationNotice();
if(forgotStatus){
forgotStatus.hidden=true;
forgotStatus.textContent="";
forgotStatus.classList.remove("is-error");
}
}
function setAuthView(mode){
const target=mode==="register"||mode==="forgot"||mode==="reset"?mode:"login";
if(loginFormEl)loginFormEl.hidden=target!=="login";
if(registerFormEl)registerFormEl.hidden=target!=="register";
if(forgotPasswordFormEl)forgotPasswordFormEl.hidden=target!=="forgot";
if(resetPasswordFormEl)resetPasswordFormEl.hidden=target!=="reset";
if(authTabsContainer)authTabsContainer.hidden=target==="forgot"||target==="reset";
document.querySelectorAll("[data-auth-tab]").forEach(button=>{
const tabMode=button.dataset.authTab==="register"?"register":"login";
button.classList.toggle("active",tabMode===target);
});
if(target==="register"){
hideVerificationNotice();
}
window.applyBmaLanguage?.();
}
function showExistingAccountNotice(email="",message=""){
if(!authExistingNotice)return;
existingAccountEmail=String(email||"").trim().toLowerCase();
if(authExistingText){
authExistingText.textContent=message||"ამ ელფოსტით ანგარიში უკვე არსებობს. გთხოვთ შეხვიდეთ ანგარიშში ან აღადგინოთ პაროლი.";
}
hideVerificationNotice();
authExistingNotice.hidden=false;
window.applyBmaLanguage?.();
}
function hideExistingAccountNotice(){
if(authExistingNotice)authExistingNotice.hidden=true;
}
function prefillLoginEmail(email){
const cleanEmail=String(email||"").trim().toLowerCase();
if(cleanEmail&&loginFormEl?.elements.email){
loginFormEl.elements.email.value=cleanEmail;
authInputState.login.email=cleanEmail;
}
}
function prefillForgotEmail(email){
const cleanEmail=String(email||"").trim().toLowerCase();
if(cleanEmail&&forgotPasswordFormEl?.elements.email){
forgotPasswordFormEl.elements.email.value=cleanEmail;
authInputState.forgot.email=cleanEmail;
}
}

function updateResendButtonState(){
if(!authResendButton)return;
const remaining=Math.max(0,Math.ceil((resendCooldownUntil-Date.now())/1000));
const isEnglish=window.bmaLanguage?.()==="en";
if(remaining>0){
authResendButton.disabled=true;
authResendButton.textContent=isEnglish?`Resend (${remaining}s)`:`ხელახლა გაგზავნა (${remaining}წმ)`;
}else{
if(resendCooldownTimer){
clearInterval(resendCooldownTimer);
resendCooldownTimer=null;
}
authResendButton.disabled=false;
authResendButton.textContent=isEnglish?"Resend email":"ხელახლა გაგზავნა";
}
}
function startResendCooldown(seconds=60){
resendCooldownUntil=Date.now()+seconds*1000;
updateResendButtonState();
if(resendCooldownTimer)clearInterval(resendCooldownTimer);
resendCooldownTimer=setInterval(updateResendButtonState,1000);
}
function showVerificationNotice(message,email="",{showLoginAction=false}={}){
if(!authVerificationNotice||!authVerificationText)return;
const cleanEmail=String(email||"").trim().toLowerCase();
if(cleanEmail)pendingVerificationEmail=cleanEmail;
hideExistingAccountNotice();
authVerificationText.textContent=message;
authVerificationNotice.hidden=false;
if(authResendButton){
authResendButton.hidden=!pendingVerificationEmail;
updateResendButtonState();
}
if(authVerificationLoginButton){
authVerificationLoginButton.hidden=!showLoginAction;
}
if(authResendStatus){
authResendStatus.hidden=true;
authResendStatus.textContent="";
authResendStatus.classList.remove("is-error");
}
window.applyBmaLanguage?.();
}
function hideVerificationNotice(){
if(authVerificationNotice)authVerificationNotice.hidden=true;
if(authVerificationLoginButton)authVerificationLoginButton.hidden=true;
if(authResendStatus){
authResendStatus.hidden=true;
authResendStatus.textContent="";
authResendStatus.classList.remove("is-error");
}
}
function syncRegisterHelperState(){
if(!registerHelperNotice||!registerFormEl)return;
const emailVal=String(registerFormEl.elements.email?.value||"").trim();
registerHelperNotice.classList.toggle("is-highlighted",Boolean(emailVal));
}
registerFormEl?.elements.email?.addEventListener("input",syncRegisterHelperState);
registerFormEl?.elements.email?.addEventListener("change",syncRegisterHelperState);

authGoToLoginButton?.addEventListener("click",()=>{
const targetEmail=existingAccountEmail||registerFormEl?.elements.email?.value||"";
resetAuthFeedback();
setAuthView("login");
prefillLoginEmail(targetEmail);
loginFormEl?.elements.password?.focus();
});
authVerificationLoginButton?.addEventListener("click",()=>{
const targetEmail=pendingVerificationEmail||registerFormEl?.elements.email?.value||"";
const error=document.getElementById("authError");
if(error)error.textContent="";
setAuthView("login");
prefillLoginEmail(targetEmail);
loginFormEl?.elements.password?.focus();
});
authGoToResetButton?.addEventListener("click",()=>{
const targetEmail=existingAccountEmail||registerFormEl?.elements.email?.value||"";
resetAuthFeedback();
setAuthView("forgot");
prefillForgotEmail(targetEmail);
forgotPasswordFormEl?.elements.email?.focus();
});
forgotPasswordButton?.addEventListener("click",()=>{
const targetEmail=loginFormEl?.elements.email?.value||existingAccountEmail||"";
resetAuthFeedback();
setAuthView("forgot");
prefillForgotEmail(targetEmail);
forgotPasswordFormEl?.elements.email?.focus();
});
forgotBackButton?.addEventListener("click",()=>{
resetAuthFeedback();
setAuthView("login");
});
resetBackButton?.addEventListener("click",()=>{
recoveryAccessToken="";
resetAuthFeedback();
setAuthView("login");
});

authResendButton?.addEventListener("click",async()=>{
const targetEmail=String(
pendingVerificationEmail
||loginFormEl?.elements.email?.value
||registerFormEl?.elements.email?.value
||""
).trim().toLowerCase();
if(!targetEmail||resendCooldownUntil>Date.now())return;
authResendButton.disabled=true;
if(authResendStatus){
authResendStatus.hidden=true;
authResendStatus.classList.remove("is-error");
}
try{
const result=await window.BMAAuth.resendConfirmationEmail(targetEmail);
if(authResendStatus){
authResendStatus.textContent=result?.message||"დადასტურების წერილი ხელახლა გაიგზავნა. შეამოწმეთ ელფოსტა და სპამის საქაღალდე.";
authResendStatus.hidden=false;
}
startResendCooldown(60);
}catch(err){
if(authResendStatus){
authResendStatus.textContent=err?.message||"წერილის ხელახლა გაგზავნა ვერ მოხერხდა.";
authResendStatus.classList.add("is-error");
authResendStatus.hidden=false;
}
updateResendButtonState();
}finally{
window.applyBmaLanguage?.();
}
});

loginFormEl.addEventListener("submit",async event=>{
event.preventDefault();
if(loginFormEl.hidden)return;
syncAuthFormValues(loginFormEl,authInputState.login);
const emailValue=String(loginFormEl.elements.email?.value||authInputState.login.email||"").trim();
const passwordValue=String(loginFormEl.elements.password?.value||authInputState.login.password||"").trim();
const error=document.getElementById("authError");
error.textContent="";
hideExistingAccountNotice();
if(!emailValue){
error.textContent="შეიყვანეთ ელფოსტა.";
loginFormEl.elements.email?.focus();
window.applyBmaLanguage?.();
return;
}
if(!passwordValue){
error.textContent="შეიყვანეთ პაროლი.";
loginFormEl.elements.password?.focus();
window.applyBmaLanguage?.();
return;
}
const submit=loginFormEl.querySelector('[type="submit"]');
submit.disabled=true;
try{
await window.BMAAuth.login(emailValue,passwordValue);
hideVerificationNotice();
await finishAuthentication();
}
catch(exception){
const status=exception?.status??exception?.details?.status??null;
const errorCode=String(exception?.error_code||exception?.code||exception?.details?.error_code||exception?.details?.code||"").trim()||null;
const raw=String(exception?.rawMessage||exception?.details?.error_description||exception?.details?.msg||exception?.details?.message||"").trim()||null;
const endpoint=String(exception?.endpoint||"token?grant_type=password");
const isClientValidation=Boolean(errorCode&&errorCode.startsWith("client_"));
const isUnconfirmed=errorCode==="email_not_confirmed"||/email not confirmed/i.test(`${raw||""} ${exception?.message||""}`);
const message=isUnconfirmed
?"ელფოსტა ჯერ არ არის დადასტურებული. გთხოვთ შეამოწმოთ ელფოსტა და დაადასტუროთ ანგარიში შესვლამდე."
:(String(exception?.message||"").trim()||raw||(errorCode?`ავტორიზაცია ვერ მოხერხდა (${errorCode}).`:"ავტორიზაცია ვერ მოხერხდა."));
if(!isClientValidation){
const isExpectedLoginRejection=errorCode==="invalid_credentials"||isUnconfirmed;
const logLogin=isExpectedLoginRejection?console.warn:console.error;
logLogin("[BMA Login Failed]",{endpoint,status,error_code:errorCode,code:errorCode,message,raw});
}
error.textContent=message;
if(isUnconfirmed){
showVerificationNotice(
"ელფოსტაზე გამოგზავნილია დადასტურების ბმული/კოდი. დაელოდეთ მეილის დადასტურებას და შემდეგ გაიარეთ შესვლა.",
emailValue
);
}
}
finally{submit.disabled=false;window.applyBmaLanguage?.()}
});
registerFormEl.addEventListener("submit",async event=>{
event.preventDefault();
if(registerFormEl.hidden)return;
syncAuthFormValues(registerFormEl,authInputState.register);
const nameValue=registerFormEl.elements.name?.value||authInputState.register.name;
const emailValue=registerFormEl.elements.email?.value||authInputState.register.email;
const locationValue=registerFormEl.elements.location?.value||authInputState.register.location;
const passwordValue=registerFormEl.elements.password?.value||authInputState.register.password;
const error=document.getElementById("authError");
error.textContent="";
hideExistingAccountNotice();
const submit=registerFormEl.querySelector('[type="submit"]');
submit.disabled=true;
try{
const result=await window.BMAAuth.register({name:nameValue,email:emailValue,location:locationValue,password:passwordValue});
if(result?.requiresConfirmation){
const noticeMsg=result.message||"ელფოსტაზე გამოგზავნილია დადასტურების ბმული/კოდი. დაელოდეთ მეილის დადასტურებას და შემდეგ გაიარეთ შესვლა.";
const targetEmail=result.email||emailValue;
if(!result.alreadyExistsUnconfirmed){
registerFormEl.reset();
syncAuthFormValues(registerFormEl,authInputState.register);
syncRegisterHelperState();
}
setAuthView("login");
prefillLoginEmail(targetEmail);
showVerificationNotice(noticeMsg,targetEmail,{showLoginAction:Boolean(result.alreadyExistsUnconfirmed)});
return;
}
hideVerificationNotice();
await finishAuthentication();
}
catch(exception){
const status=exception?.status??exception?.details?.status??null;
const errorCode=String(exception?.error_code||exception?.code||exception?.details?.error_code||exception?.details?.code||"").trim()||null;
const raw=String(exception?.rawMessage||exception?.details?.error_description||exception?.details?.msg||exception?.details?.message||"").trim()||null;
const endpoint=String(exception?.endpoint||"signup");
const isAlreadyRegistered=/user_already_exists|email_exists/i.test(errorCode||"")||/user already registered|already been registered|email address.*exists|already exists/i.test(`${raw||""} ${exception?.message||""}`);
const fallbackDetail=isAlreadyRegistered
?"ამ ელფოსტით ანგარიში უკვე არსებობს. გთხოვთ შეხვიდეთ ანგარიშში ან აღადგინოთ პაროლი."
:(raw||(errorCode?`რეგისტრაციის შეცდომა (${errorCode}${status?`, HTTP ${status}`:""}).`:""));
const displayMessage=isAlreadyRegistered
?"ამ ელფოსტით ანგარიში უკვე არსებობს. გთხოვთ შეხვიდეთ ანგარიშში ან აღადგინოთ პაროლი."
:(String(exception?.message||"").trim()||fallbackDetail||"ანგარიშის შექმნა ვერ მოხერხდა.");
const isClientValidation=Boolean(errorCode&&errorCode.startsWith("client_"));
if(!isClientValidation){
const isExpectedSignupRejection=isAlreadyRegistered||errorCode==="weak_password";
const logSignup=isExpectedSignupRejection?console.warn:console.error;
logSignup("[BMA Registration Failed]",{
endpoint,
status,
error_code:errorCode,
code:errorCode,
message:displayMessage,
raw,
details:exception?.details??null
});
}
if(isAlreadyRegistered){
error.textContent="";
showExistingAccountNotice(emailValue,displayMessage);
}else{
error.textContent=displayMessage;
}
}
finally{submit.disabled=false;window.applyBmaLanguage?.()}
});
forgotPasswordFormEl?.addEventListener("submit",async event=>{
event.preventDefault();
if(forgotPasswordFormEl.hidden)return;
syncAuthFormValues(forgotPasswordFormEl,authInputState.forgot);
const emailValue=forgotPasswordFormEl.elements.email?.value??authInputState.forgot.email;
const error=document.getElementById("authError");
error.textContent="";
if(forgotStatus){
forgotStatus.hidden=true;
forgotStatus.classList.remove("is-error");
}
const submit=forgotPasswordFormEl.querySelector('[type="submit"]');
submit.disabled=true;
try{
const result=await window.BMAAuth.requestPasswordReset(emailValue);
if(forgotStatus){
forgotStatus.textContent=result?.message||"პაროლის აღდგენის ბმული გამოგზავნილია თქვენს ელფოსტაზე. შეამოწმეთ შემოსული წერილები და სპამის საქაღალდე.";
forgotStatus.hidden=false;
}
}catch(exception){
error.textContent=exception?.message||"პაროლის აღდგენის ბმულის გაგზავნა ვერ მოხერხდა.";
}finally{
submit.disabled=false;
window.applyBmaLanguage?.();
}
});
resetPasswordFormEl?.addEventListener("submit",async event=>{
event.preventDefault();
if(resetPasswordFormEl.hidden)return;
const passwordValue=String(resetPasswordFormEl.elements.password?.value??"").trim();
const confirmValue=String(resetPasswordFormEl.elements.confirmPassword?.value??"").trim();
const error=document.getElementById("authError");
error.textContent="";
if(passwordValue!==confirmValue){
error.textContent="პაროლები არ ემთხვევა.";
window.applyBmaLanguage?.();
return;
}
const submit=resetPasswordFormEl.querySelector('[type="submit"]');
submit.disabled=true;
try{
await window.BMAAuth.updatePassword(passwordValue,recoveryAccessToken);
recoveryAccessToken="";
resetPasswordFormEl.reset();
resetAuthFeedback();
setAuthView("login");
showToast("პაროლი წარმატებით განახლდა. ახლა შეგიძლიათ შეხვიდეთ ახალი პაროლით.",4500);
}catch(exception){
error.textContent=exception?.message||"პაროლის განახლება ვერ მოხერხდა.";
}finally{
submit.disabled=false;
window.applyBmaLanguage?.();
}
});

// React to centralized Supabase email verification / password recovery callbacks from account.js.
function applyAuthCallbackPayload(payload){
if(!payload)return;
if(payload.status==="recovery"&&payload.accessToken){
recoveryAccessToken=payload.accessToken;
resetAuthFeedback();
setAuthView("reset");
showModal(document.getElementById("authModal"));
return;
}
if(payload.status==="success"){
resetAuthFeedback();
const authModalEl=document.getElementById("authModal");
if(authModalEl&&!authModalEl.hidden)closeModal(authModalEl);
showToast(payload.message||"ელფოსტა წარმატებით დადასტურდა! თქვენ უკვე შესული ხართ ანგარიშში.",5000);
window.applyBmaLanguage?.();
return;
}
if(payload.status==="verified_only"){
resetAuthFeedback();
setAuthView("login");
showVerificationNotice(payload.message||"ელფოსტა წარმატებით დადასტურდა! ახლა შეგიძლიათ გაიაროთ შესვლა.");
showModal(document.getElementById("authModal"));
return;
}
if(payload.status==="error"){
resetAuthFeedback();
setAuthView("login");
const errEl=document.getElementById("authError");
if(errEl)errEl.textContent=payload.message||"ელფოსტის დადასტურება ვერ მოხერხდა. გთხოვთ სცადოთ შესვლა.";
showModal(document.getElementById("authModal"));
window.applyBmaLanguage?.();
}
}
document.addEventListener("bma:authcallback",event=>applyAuthCallbackPayload(event.detail));
const initialAuthCallback=window.BMAAuth?.consumePendingAuthCallback?.();
if(initialAuthCallback)applyAuthCallbackPayload(initialAuthCallback);

const searchPanel=document.getElementById("searchPanel"),searchInput=document.getElementById("globalSearch");
let searchCloseTimer=null;
document.addEventListener("bma:postdeleted",loadApprovedPosts);
document.addEventListener("bma:postmoderated",loadApprovedPosts);
document.addEventListener("bma:postupdated",loadApprovedPosts);
document.addEventListener("visibilitychange",()=>{
if(!document.hidden)loadApprovedPosts();
});
function openSearch(){
clearTimeout(searchCloseTimer);
searchPanel.classList.remove("is-closing");
searchPanel.hidden=false;
searchInput.focus();
}
function closeSearch(){
if(searchPanel.hidden||searchPanel.classList.contains("is-closing"))return;
searchPanel.classList.add("is-closing");
searchCloseTimer=setTimeout(()=>{
searchPanel.hidden=true;
searchPanel.classList.remove("is-closing");
searchInput.value="";
renderPosts(activePostCategory,"");
},window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180);
}
function toggleSearch(){
if(searchPanel.hidden||searchPanel.classList.contains("is-closing"))openSearch();
else closeSearch();
}
const headerSearchForm=document.getElementById("headerSearchForm");
const headerSearchInput=document.getElementById("headerSearchInput");
const headerSearchClear=document.getElementById("headerSearchClear");
function syncHeaderSearch(value){
if(headerSearchInput&&headerSearchInput.value!==value)headerSearchInput.value=value;
if(searchInput&&searchInput.value!==value)searchInput.value=value;
if(headerSearchClear)headerSearchClear.hidden=!value.trim();
}
function handleSearchQuery(value){
syncHeaderSearch(value);
renderPosts(activePostCategory,value);
}
headerSearchForm?.addEventListener("submit",event=>{
event.preventDefault();
handleSearchQuery(headerSearchInput?.value||"");
document.getElementById("latest-posts")?.scrollIntoView({behavior:"smooth"});
});
headerSearchInput?.addEventListener("input",()=>{
handleSearchQuery(headerSearchInput.value);
});
headerSearchClear?.addEventListener("click",()=>{
handleSearchQuery("");
headerSearchInput?.focus();
});
document.querySelector(".search-toggle").addEventListener("click",toggleSearch);
document.querySelector(".secondary-action")?.addEventListener("click",()=>{
if(headerSearchInput&&window.innerWidth>1024){
headerSearchInput.focus();
}else{
toggleSearch();
}
});
document.querySelector(".search-close").addEventListener("click",()=>{
syncHeaderSearch("");
closeSearch();
});
searchInput.addEventListener("input",()=>handleSearchQuery(searchInput.value));
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!searchPanel.hidden)closeSearch()});
const mainNav=document.querySelector(".main-nav");
let menuCloseTimer=null;
function setMenuOpen(open){
if(open){
clearTimeout(menuCloseTimer);
mainNav.classList.remove("is-closing");
mainNav.classList.add("open");
return;
}
if(!mainNav.classList.contains("open")||mainNav.classList.contains("is-closing"))return;
mainNav.classList.add("is-closing");
menuCloseTimer=setTimeout(()=>{mainNav.classList.remove("open","is-closing");menuCloseTimer=null},window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180);
}
document.querySelector(".menu-button").addEventListener("click",()=>setMenuOpen(!mainNav.classList.contains("open")||mainNav.classList.contains("is-closing")));
document.querySelectorAll(".main-nav a").forEach(link=>link.addEventListener("click",()=>setMenuOpen(false)));

// Responsive Left Aside Off-Canvas Drawer (Phones & Tablets <= 1024px)
(function setupLeftAsideDrawer(){
const drawer=document.getElementById("leftAsideDrawer");
const toggleBtn=document.getElementById("asideDrawerToggle");
const closeBtn=document.getElementById("asideDrawerClose");
const backdrop=document.getElementById("asideDrawerBackdrop");
if(!drawer||!toggleBtn)return;
const desktopMq=window.matchMedia("(min-width: 1025px)");
function setDrawerOpen(open){
const shouldOpen=Boolean(open)&&!desktopMq.matches;
drawer.classList.toggle("is-drawer-open",shouldOpen);
document.body.classList.toggle("is-drawer-open",shouldOpen);
toggleBtn.setAttribute("aria-expanded",String(shouldOpen));
if(backdrop)backdrop.hidden=!shouldOpen;
if(shouldOpen){
closeBtn?.focus({preventScroll:true});
}
}
toggleBtn.addEventListener("click",()=>{
setDrawerOpen(!drawer.classList.contains("is-drawer-open"));
});
closeBtn?.addEventListener("click",()=>{
setDrawerOpen(false);
toggleBtn.focus({preventScroll:true});
});
backdrop?.addEventListener("click",()=>setDrawerOpen(false));
document.addEventListener("keydown",event=>{
if(event.key==="Escape"&&drawer.classList.contains("is-drawer-open")){
setDrawerOpen(false);
toggleBtn.focus({preventScroll:true});
}
});
drawer.querySelectorAll(".aside-drawer-link, [data-open], .secondary-action").forEach(el=>{
el.addEventListener("click",()=>{
if(!desktopMq.matches)setDrawerOpen(false);
});
});
desktopMq.addEventListener?.("change",()=>{
if(desktopMq.matches)setDrawerOpen(false);
});
})();

(function setupGlobalFeedScrollAndViewportBar(){
const feed=document.getElementById("latest-posts");
if(!feed)return;
const desktopMq=window.matchMedia("(min-width: 1025px)");
const reducedMotionMq=window.matchMedia("(prefers-reduced-motion: reduce)");
const hasOpenOverlay=()=>Boolean(document.querySelector('.modal-backdrop:not([hidden]), .confirm-backdrop:not([hidden]), .search-panel:not([hidden]), .account-dropdown:not([hidden])'));

// Mount far-right viewport-edge scrollbar synced with the center feed.
const track=document.createElement("div");
track.className="viewport-feed-scrollbar";
track.setAttribute("aria-hidden","true");
track.hidden=true;
const thumb=document.createElement("div");
thumb.className="viewport-feed-scrollbar-thumb";
track.appendChild(thumb);
document.body.appendChild(track);

let thumbHeight=36;
let maxThumbTop=0;
let maxScroll=0;
let isDragging=false;
let dragStartY=0;
let dragStartScrollTop=0;
let wheelTargetTop=feed.scrollTop;
let wheelRafId=null;
let wheelResetTimer=null;

const getMaxScroll=()=>Math.max(0,feed.scrollHeight-feed.clientHeight);

function syncThumb(){
if(!desktopMq.matches){
track.hidden=true;
return;
}
maxScroll=getMaxScroll();
if(maxScroll<=1){
track.hidden=true;
return;
}
track.hidden=false;
const trackHeight=track.clientHeight;
if(trackHeight<=0)return;
const ratio=Math.min(1,feed.clientHeight/feed.scrollHeight);
thumbHeight=Math.min(trackHeight,Math.max(36,Math.round(trackHeight*ratio)));
maxThumbTop=Math.max(0,trackHeight-thumbHeight);
const progress=maxScroll>0?Math.min(1,Math.max(0,feed.scrollTop/maxScroll)):0;
const thumbTop=progress*maxThumbTop;
thumb.style.height=`${thumbHeight}px`;
thumb.style.transform=`translate3d(0, ${thumbTop}px, 0)`;
}

function stopWheelAnimation(){
if(wheelRafId!==null){
cancelAnimationFrame(wheelRafId);
wheelRafId=null;
}
clearTimeout(wheelResetTimer);
if(!isDragging)feed.style.scrollBehavior="";
}

function scheduleScrollBehaviorRestore(){
clearTimeout(wheelResetTimer);
wheelResetTimer=setTimeout(()=>{
if(!isDragging&&wheelRafId===null){
feed.style.scrollBehavior="";
}
},160);
}

function animateWheelStep(){
const diff=wheelTargetTop-feed.scrollTop;
if(Math.abs(diff)<0.6){
feed.scrollTop=wheelTargetTop;
wheelRafId=null;
scheduleScrollBehaviorRestore();
return;
}
feed.scrollTop+=diff*0.24;
wheelRafId=requestAnimationFrame(animateWheelStep);
}

const normalizeWheelDelta=event=>{
if(event.deltaMode===1)return event.deltaY*16;
if(event.deltaMode===2)return event.deltaY*(feed.clientHeight||window.innerHeight);
return event.deltaY;
};

// Keep thumb synced on feed scroll, resize, content updates, and image loads.
feed.addEventListener("scroll",syncThumb,{passive:true});
window.addEventListener("resize",syncThumb,{passive:true});
window.addEventListener("load",syncThumb,{passive:true});
desktopMq.addEventListener?.("change",()=>{
stopWheelAnimation();
syncThumb();
});
document.addEventListener("bma:postsrendered",()=>requestAnimationFrame(syncThumb));
if(typeof ResizeObserver==="function"){
const ro=new ResizeObserver(()=>syncThumb());
ro.observe(feed);
const inner=feed.querySelector(".reddit-feed-inner");
if(inner)ro.observe(inner);
}
const postGrid=document.getElementById("postGrid");
if(postGrid&&typeof MutationObserver==="function"){
const mo=new MutationObserver(()=>requestAnimationFrame(syncThumb));
mo.observe(postGrid,{childList:true,subtree:false});
}

// Dragging the far-right thumb drives feed scroll directly without lag.
thumb.addEventListener("pointerdown",event=>{
if(event.button!==0||!desktopMq.matches)return;
event.preventDefault();
event.stopPropagation();
stopWheelAnimation();
syncThumb();
isDragging=true;
dragStartY=event.clientY;
dragStartScrollTop=feed.scrollTop;
feed.style.scrollBehavior="auto";
track.classList.add("is-dragging");
thumb.setPointerCapture?.(event.pointerId);
});
thumb.addEventListener("pointermove",event=>{
if(!isDragging||maxThumbTop<=0)return;
const deltaY=event.clientY-dragStartY;
const nextScroll=dragStartScrollTop+(deltaY/maxThumbTop)*maxScroll;
feed.scrollTop=Math.min(maxScroll,Math.max(0,nextScroll));
});
const endDrag=event=>{
if(!isDragging)return;
isDragging=false;
track.classList.remove("is-dragging");
feed.style.scrollBehavior="";
if(event?.pointerId!=null){
try{thumb.releasePointerCapture?.(event.pointerId)}catch{}
}
syncThumb();
};
thumb.addEventListener("pointerup",endDrag);
thumb.addEventListener("pointercancel",endDrag);

// Clicking the track outside the thumb jumps smoothly to that position.
track.addEventListener("pointerdown",event=>{
if(event.target!==track||event.button!==0||!desktopMq.matches)return;
event.preventDefault();
stopWheelAnimation();
syncThumb();
const rect=track.getBoundingClientRect();
const clickOffset=event.clientY-rect.top-thumbHeight/2;
const ratio=maxThumbTop>0?Math.min(1,Math.max(0,clickOffset/maxThumbTop)):0;
feed.scrollTo({
top:ratio*maxScroll,
behavior:reducedMotionMq.matches?"auto":"smooth"
});
});

// Forward vertical wheel/trackpad scrolling from anywhere outside the header and open modals.
document.addEventListener("wheel",event=>{
if(!desktopMq.matches||event.defaultPrevented||event.ctrlKey)return;
if(Math.abs(event.deltaY)<0.01&&Math.abs(event.deltaX)>0)return;
if(hasOpenOverlay())return;
const target=event.target instanceof Element?event.target:null;
if(target){
if(target.closest(".topbar, header, .modal, .post-details-modal, .confirm-modal, [role=\"dialog\"], textarea, select"))return;
if(feed.contains(target)){
// Cancel any forwarded wheel easing when the user directly scrolls the feed.
if(wheelRafId!==null)stopWheelAnimation();
return;
}
}
if(getComputedStyle(feed).overflowY==="visible")return;
const deltaY=normalizeWheelDelta(event);
if(!Number.isFinite(deltaY)||deltaY===0)return;
event.preventDefault();
const currentMax=getMaxScroll();
const isTrackpadPixel=event.deltaMode===0&&Math.abs(deltaY)<48;
feed.style.scrollBehavior="auto";
if(reducedMotionMq.matches||isTrackpadPixel){
stopWheelAnimation();
feed.scrollTop=Math.min(currentMax,Math.max(0,feed.scrollTop+deltaY));
scheduleScrollBehaviorRestore();
}else{
const base=wheelRafId!==null?wheelTargetTop:feed.scrollTop;
wheelTargetTop=Math.min(currentMax,Math.max(0,base+deltaY));
if(wheelRafId===null){
wheelRafId=requestAnimationFrame(animateWheelStep);
}
}
},{passive:false});

syncThumb();
})();

(function setupRightQuoteCarousel(){
const carousel=document.getElementById("rightQuoteCarousel");
if(!carousel)return;
const slides=Array.from(carousel.querySelectorAll(".right-quote-slide"));
const dots=Array.from(carousel.querySelectorAll(".right-quote-dot"));
if(slides.length<2)return;

const INTERVAL_MS=3000;
let activeIndex=0;
let timerId=null;
let isPaused=false;

function showSlide(index){
const next=((index%slides.length)+slides.length)%slides.length;
activeIndex=next;
slides.forEach((slide,idx)=>{
const active=idx===next;
slide.classList.toggle("is-active",active);
slide.setAttribute("aria-hidden",active?"false":"true");
});
dots.forEach((dot,idx)=>{
const active=idx===next;
dot.classList.toggle("is-active",active);
dot.setAttribute("aria-selected",active?"true":"false");
});
}

function stopTimer(){
if(timerId!==null){
window.clearInterval(timerId);
timerId=null;
}
}

function startTimer(){
stopTimer();
if(isPaused||document.hidden)return;
timerId=window.setInterval(()=>{
showSlide(activeIndex+1);
},INTERVAL_MS);
}

dots.forEach(dot=>{
dot.addEventListener("click",()=>{
const target=Number(dot.dataset.quoteTarget);
if(!Number.isFinite(target))return;
showSlide(target);
startTimer();
});
});

carousel.addEventListener("mouseenter",()=>{
isPaused=true;
stopTimer();
});
carousel.addEventListener("mouseleave",()=>{
isPaused=false;
startTimer();
});
carousel.addEventListener("focusin",()=>{
isPaused=true;
stopTimer();
});
carousel.addEventListener("focusout",event=>{
if(carousel.contains(event.relatedTarget))return;
isPaused=false;
startTimer();
});
document.addEventListener("visibilitychange",()=>{
if(document.hidden)stopTimer();
else startTimer();
});

showSlide(0);
startTimer();
})();
