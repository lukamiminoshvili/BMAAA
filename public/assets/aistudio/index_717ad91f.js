const animalPosts=window.BMAAnimalPosts||[];
const bookPosts=[];
const getPosts=()=>JSON.parse(localStorage.getItem("bmaPosts")||"[]");
const FAVORITES_KEY="bmaFavorites";
const getFavoriteStorage=()=>JSON.parse(localStorage.getItem(FAVORITES_KEY)||"[]");
const favoriteOwner=()=>window.BMAAuth?.currentUser()?.id||"__guest__";
const getFavorites=()=>{
const stored=getFavoriteStorage();
if(Array.isArray(stored))return stored;
const favorites=stored?.[favoriteOwner()];
return Array.isArray(favorites)?favorites:[];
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
function cardTemplate(post){
const saved=getFavorites().some(id=>String(id)===String(post.id));
const favoriteLabel=saved?"ფავორიტებიდან ამოღება":"ფავორიტებში შენახვა";
const profile=post.authorId?window.BMAAuth?.findUser(post.authorId):null;
const authorAvatar=profile?.profilePicture||post.authorAvatar;
const authorName=profile?.name||post.authorName||"მომხმარებელი";
const author=post.authorId?`<a class="post-author" href="profile.html?user=${encodeURIComponent(post.authorId)}">${authorAvatar?`<img src="${escapeHtml(authorAvatar)}" alt="">`:`<span class="post-author-fallback">${escapeHtml(window.BMAAuth?.initials(authorName)||"")}</span>`}<span>${escapeHtml(authorName)}</span></a>`:"";
const photo=Array.isArray(post.photos)&&post.photos.length?post.photos[0]:post.photo;
return`<article class="post-card ${photo?"has-image":""}" data-id="${post.id}" data-category="${post.category}" data-author-id="${escapeHtml(post.authorId||"")}">${author}${photo?`<img class="post-image" src="${escapeHtml(photo)}" alt="${escapeHtml(post.title)}">`:""}<div class="badge-row"><span class="badge ${post.badge||""}">${escapeHtml(post.status)}</span><span class="meta-pill">${escapeHtml(post.date||"დღეს")}</span></div><button class="favorite ${saved?"saved":""}" type="button" aria-pressed="${saved}" aria-label="${favoriteLabel}" title="${favoriteLabel}">★</button><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.description)}</p><div class="card-location">📍 ${escapeHtml(post.location)}</div><div class="card-footer"><button type="button" class="details-button">დეტალების ნახვა</button><button type="button" class="call-button">დაკავშირება</button></div></article>`;
}
function miniTemplate(post){
return`<article class="mini-card" data-id="${post.id}" data-category="${post.category||"animals"}" data-author-id="${escapeHtml(post.authorId||"")}"><div class="badge-row"><span class="badge ${post.badge||""}">${escapeHtml(post.status)}</span><span class="meta-pill">📍 ${escapeHtml(post.location)}</span></div><h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.description)}</p><div class="card-footer"><button type="button" class="details-button">დეტალების ნახვა</button><button type="button" class="call-button">დაკავშირება</button></div></article>`;
}
let favoritesOnly=false;
let activePostCategory="all";
let activePostSearch="";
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
const categoryNames={animals:"ცხოველები",books:"წიგნები",help:"დახმარება",shelters:"თავშესაფრები",events:"მოვლენები"};
posts=posts.filter(post=>[post.title,post.description,post.location,categoryNames[post.category]||post.category,post.status].join(" ").toLocaleLowerCase().includes(term));
}
const emptyFavorites=favoritesOnly&&!term&&getFavorites().length===0;
const visiblePosts=favoritesOnly||term?posts:posts.slice(0,6);
document.getElementById("postGrid").innerHTML=visiblePosts.length?visiblePosts.map(cardTemplate).join(""):`<div class="mini-card post-grid-empty" style="grid-column:1/-1"><h3>${emptyFavorites?"ფავორიტები ჯერ არ გაქვთ":"შედეგი ვერ მოიძებნა"}</h3><p>${emptyFavorites?"დააჭირეთ ვარსკვლავს განცხადებაზე მის შესანახად.":"შეცვალეთ ძიების კრიტერიუმები."}</p></div>`;
window.applyBmaLanguage?.();
}
function showToast(message){const toast=document.getElementById("toast");toast.textContent=message;window.applyBmaLanguage?.();toast.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2600)}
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
function openModal(id){
if(id==="postModal"&&!window.BMAAuth.currentUser()){
const category=document.querySelector('#postForm [name="category"]').value;
localStorage.setItem("bmaPendingPost",category||"new");
document.getElementById("authError").textContent="";
showModal(document.getElementById("authModal"));
return;
}
showModal(document.getElementById(id));
}
function closeModal(modal){
if(modal.hidden)return Promise.resolve();
const existingClose=modalCloseStates.get(modal);
if(existingClose)return existingClose.promise;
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
const photoInput=document.querySelector('#postForm [name="photos"]');
const videoInput=document.querySelector('#postForm [name="video"]');
const imagePreview=document.getElementById("imagePreview");
const mediaPreviewList=document.getElementById("mediaPreviewList");
const formError=document.getElementById("formError");
const postCategorySelect=document.querySelector('#postForm [name="category"]');
const postStatusSelect=document.querySelector('#postForm [name="status"]');
const photoFieldLabel=document.getElementById("photoFieldLabel");
const photoRequiredMark=document.getElementById("photoRequiredMark");
const photoHelp=document.getElementById("photoHelp");
const postStatusesByCategory={
animals:["დაკარგული","ნაპოვნი","შვილად აყვანა","დახმარება სჭირდება"],
books:["გაცემული","გაცვლა","ძიება"],
help:["დახმარება","დახმარება სჭირდება","საყოფაცხოვრებო ნივთები"],
shelters:["ბავშვების სახლი","მოხუცთა სახლი","ცხოველთა სახლი"],
events:["მოხალისეობა","თავშესაფრის ვიზიტი","სხვა"]
};
function updatePostStatuses(){
const statuses=postStatusesByCategory[postCategorySelect.value]||[];
const photosRequired=["animals","books"].includes(postCategorySelect.value);
postStatusSelect.replaceChildren(
new Option("აირჩიეთ სტატუსი","",{disabled:true,selected:true}),
...statuses.map(status=>new Option(status,status))
);
photoInput.required=photosRequired;
photoRequiredMark.hidden=!photosRequired;
photoFieldLabel.textContent=photosRequired?"ატვირთეთ ფოტოები (1–5 აუცილებელია)":"ატვირთეთ ფოტოები (არასავალდებულო)";
photoHelp.textContent=photosRequired
?"აირჩიეთ 1-დან 5-მდე ფოტო (PNG ან JPG)."
:"ფოტოს ატვირთვა არასავალდებულოა. შეგიძლიათ ატვირთოთ მაქსიმუმ 5 ფოტო.";
window.applyBmaLanguage?.();
}
postCategorySelect.addEventListener("change",updatePostStatuses);
updatePostStatuses();
function getVideoMimeType(file){
if(file.type.startsWith("video/"))return file.type;
const types={mp4:"video/mp4",m4v:"video/mp4",webm:"video/webm",ogv:"video/ogg",ogg:"video/ogg",mov:"video/quicktime"};
return types[file.name.split(".").pop().toLowerCase()]||"";
}
function clearMediaPreview(){
previewObjectUrls.forEach(url=>URL.revokeObjectURL(url));
previewObjectUrls=[];
mediaPreviewList.replaceChildren();
imagePreview.hidden=true;
}
function renderMediaPreview(){
clearMediaPreview();
const files=[...photoInput.files,...(videoInput.files[0]?[videoInput.files[0]]:[])];
files.forEach(file=>{
const item=document.createElement("div");
item.className="media-preview-item";
const previewUrl=URL.createObjectURL(file);
previewObjectUrls.push(previewUrl);
if(file.type.startsWith("image/")){
const image=document.createElement("img");
image.src=previewUrl;
image.alt=file.name;
item.appendChild(image);
}else if(getVideoMimeType(file)){
const video=document.createElement("video");
video.src=previewUrl;
video.controls=true;
video.muted=true;
video.preload="metadata";
video.setAttribute("aria-label",file.name);
item.appendChild(video);
}
const name=document.createElement("span");
name.textContent=file.name;
item.appendChild(name);
mediaPreviewList.appendChild(item);
});
imagePreview.hidden=files.length===0;
}
photoInput.addEventListener("change",()=>{
formError.textContent="";
if(photoInput.files.length>5){
photoInput.value="";
formError.textContent="მაქსიმუმ 5 ფოტოს ატვირთვა შეგიძლიათ.";
}
renderMediaPreview();
});
videoInput.addEventListener("change",()=>{
formError.textContent="";
const file=videoInput.files[0];
if(file&&!getVideoMimeType(file)){
videoInput.value="";
formError.textContent="აირჩიეთ ვიდეო ფაილი.";
}
renderMediaPreview();
});
document.getElementById("animalGrid").innerHTML=animalPosts.map(miniTemplate).join("");
document.getElementById("bookGrid").innerHTML=bookPosts.map(miniTemplate).join("");
window.applyBmaLanguage?.();
renderPosts();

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
}
document.querySelectorAll("[data-auth-tab]").forEach(tab=>tab.addEventListener("click",()=>{
const register=tab.dataset.authTab==="register";
document.getElementById("loginForm").hidden=register;
document.getElementById("registerForm").hidden=!register;
document.querySelectorAll("[data-auth-tab]").forEach(button=>button.classList.toggle("active",button===tab));
document.getElementById("authError").textContent="";
}));
document.querySelectorAll(".modal-backdrop").forEach(backdrop=>{backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeModal(backdrop)});backdrop.querySelector(".modal-close").addEventListener("click",()=>closeModal(backdrop))});
document.querySelectorAll("[data-category]").forEach(button=>button.addEventListener("click",()=>{const category=button.dataset.category||"all";renderPosts(category==="all"?"all":category);document.getElementById("latest-posts").scrollIntoView({behavior:"smooth"})}));
const favoritesToggle=document.getElementById("favoritesToggle");
favoritesToggle.addEventListener("click",()=>{
favoritesOnly=!favoritesOnly;
favoritesToggle.classList.toggle("active",favoritesOnly);
favoritesToggle.setAttribute("aria-pressed",String(favoritesOnly));
renderPosts(activePostCategory,activePostSearch);
});
document.addEventListener("bma:authchange",()=>renderPosts(activePostCategory,activePostSearch));

document.getElementById("postGrid").addEventListener("click",event=>{
const favorite=event.target.closest(".favorite");
if(favorite){
const card=favorite.closest(".post-card");
const id=Number(card.dataset.id);
const favorites=getFavorites();
const exists=favorites.some(item=>String(item)===String(id));
const next=exists?favorites.filter(item=>String(item)!==String(id)):[...favorites,id];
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
const category=String(data.get("category")||"").trim();
const status=String(data.get("status")||"").trim();
const title=String(data.get("title")||"").trim();
const location=String(data.get("location")||"").trim();
const description=String(data.get("description")||"").trim();
const photoFiles=Array.from(photoInput.files);
const videoFile=videoInput.files[0];
const photosRequired=["animals","books"].includes(category);
if(!category||!status||!title||!location||!description){
formError.textContent="შეავსეთ სავალდებულო ველები";
return;
}
if(photoFiles.length>5){
formError.textContent="მაქსიმუმ 5 ფოტოს ატვირთვა შეგიძლიათ.";
return;
}
if(photosRequired&&photoFiles.length===0){
formError.textContent="ცხოველებისა და წიგნების განცხადებისთვის ატვირთეთ მინიმუმ ერთი ფოტო.";
return;
}
if(videoFile&&!getVideoMimeType(videoFile)){formError.textContent="აირჩიეთ ვიდეო ფაილი.";return}
const submitButton=form.querySelector('[type="submit"]');
formError.textContent="";
submitButton.disabled=true;
let videoId="";
let postSaved=false;
try{
const photos=[];
for(const file of photoFiles)photos.push(await compressUploadedImage(file));
const author=window.BMAAuth.currentUser();
if(!author){
await closeModal(document.getElementById("postModal"));
localStorage.setItem("bmaPendingPost",category||"new");
openModal("authModal");
return;
}
if(videoFile){
const videoType=getVideoMimeType(videoFile);
const videoBlob=videoFile.type===videoType?videoFile:new Blob([videoFile],{type:videoType});
videoId=await window.BMAPostMedia.saveVideo(videoBlob);
}
const post={id:Date.now(),category,status,title,location,description,photo:photos[0],photos,...(videoId?{videoId}:{}),date:"დღეს",authorId:author.id,authorName:author.name,authorAvatar:author.profilePicture,badge:category==="books"?"blue":category==="help"?"orange":""};
const custom=JSON.parse(localStorage.getItem("bmaPosts")||"[]");
custom.unshift(post);
try{
localStorage.setItem("bmaPosts",JSON.stringify(custom));
postSaved=true;
}
catch(error){
if(videoId){
try{await window.BMAPostMedia.deleteVideo(videoId)}
catch(cleanupError){console.error(cleanupError)}
videoId="";
}
formError.textContent="განცხადების შენახვა ვერ მოხერხდა. შესაძლოა საცავის სივრცე ამოიწურა.";
return;
}
clearMediaPreview();
await closeModal(document.getElementById("postModal"));
form.reset();
updatePostStatuses();
renderPosts();
showToast("განცხადება წარმატებით გამოაქვეყნდა");
}catch(error){
if(videoId&&!postSaved){
try{await window.BMAPostMedia.deleteVideo(videoId)}
catch(cleanupError){console.error(cleanupError)}
}
formError.textContent=error instanceof Error?error.message:"ფოტოს დამუშავება ვერ მოხერხდა. სცადეთ სხვა სურათი.";
}finally{
submitButton.disabled=false;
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
document.getElementById("loginForm").addEventListener("submit",async event=>{
event.preventDefault();
const data=new FormData(event.currentTarget);
const error=document.getElementById("authError");
error.textContent="";
const submit=event.currentTarget.querySelector('[type="submit"]');
submit.disabled=true;
try{await window.BMAAuth.login(data.get("email"),data.get("password"));await finishAuthentication()}
catch(exception){error.textContent=exception.message||"ავტორიზაცია ვერ მოხერხდა."}
finally{submit.disabled=false;window.applyBmaLanguage?.()}
});
document.getElementById("registerForm").addEventListener("submit",async event=>{
event.preventDefault();
const data=new FormData(event.currentTarget);
const error=document.getElementById("authError");
error.textContent="";
const submit=event.currentTarget.querySelector('[type="submit"]');
submit.disabled=true;
try{await window.BMAAuth.register({name:data.get("name"),email:data.get("email"),password:data.get("password")});await finishAuthentication()}
catch(exception){error.textContent=exception.message||"ანგარიშის შექმნა ვერ მოხერხდა."}
finally{submit.disabled=false;window.applyBmaLanguage?.()}
});

const searchPanel=document.getElementById("searchPanel"),searchInput=document.getElementById("globalSearch");
let searchCloseTimer=null;
document.addEventListener("bma:postdeleted",()=>renderPosts("all",searchInput.value));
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
renderPosts();
},window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:180);
}
function toggleSearch(){
if(searchPanel.hidden||searchPanel.classList.contains("is-closing"))openSearch();
else closeSearch();
}
document.querySelector(".search-toggle").addEventListener("click",toggleSearch);
document.querySelector(".secondary-action").addEventListener("click",toggleSearch);
document.querySelector(".search-close").addEventListener("click",closeSearch);
searchInput.addEventListener("input",()=>renderPosts("all",searchInput.value));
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
