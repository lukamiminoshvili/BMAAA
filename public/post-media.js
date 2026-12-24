(() => {
  const DATABASE_NAME = "bma-post-media";
  const STORE_NAME = "videos";
  let databasePromise;

  function openDatabase() {
    if (!window.indexedDB) {
      return Promise.reject(new Error("ვიდეოს საცავი მიუწვდომელია."));
    }
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = null;
        };
        resolve(database);
      };
      request.onerror = () => {
        databasePromise = null;
        reject(new Error("ვიდეოს საცავი მიუწვდომელია."));
      };
      request.onblocked = () => {
        databasePromise = null;
        reject(new Error("დახურეთ საიტის სხვა ჩანართები და სცადეთ ხელახლა."));
      };
    });
    return databasePromise;
  }

  async function saveVideo(blob) {
    if (!(blob instanceof Blob)) throw new Error("ვიდეო ფაილი არასწორია.");
    const database = await openDatabase();
    const id = `video-${window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({ id, blob });
      transaction.oncomplete = () => resolve(id);
      transaction.onerror = transaction.onabort = () => {
        reject(new Error("ვიდეოს შენახვა ვერ მოხერხდა. სცადეთ უფრო მცირე ფაილი."));
      };
    });
  }

  async function getVideo(id) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result?.blob || null);
      request.onerror = () => reject(new Error("ვიდეოს ჩატვირთვა ვერ მოხერხდა."));
      transaction.onabort = () => reject(new Error("ვიდეოს ჩატვირთვა ვერ მოხერხდა."));
    });
  }

  async function deleteVideo(id) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = resolve;
      transaction.onabort = transaction.onerror = () =>
        reject(new Error("ვიდეოს გასუფთავება ვერ მოხერხდა."));
    });
  }

  async function cleanupUnused() {
    if (!window.BMAPosts?.fetchPosts) return;
    let posts;
    try {
      posts = await window.BMAPosts.fetchPosts({ status: "all" });
    } catch {
      return;
    }
    const usedIds = new Set(posts.map(post => post.videoId).filter(Boolean));
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => {
        request.result.forEach(video => {
          if (!usedIds.has(video.id)) store.delete(video.id);
        });
      };
      request.onerror = () => reject(new Error("გამოუყენებელი ვიდეოების გასუფთავება ვერ მოხერხდა."));
      transaction.oncomplete = resolve;
      transaction.onabort = transaction.onerror = () =>
        reject(new Error("გამოუყენებელი ვიდეოების გასუფთავება ვერ მოხერხდა."));
    });
  }

  window.BMAPostMedia = { saveVideo, getVideo, deleteVideo, cleanupUnused };
  document.addEventListener("bma:postdeleted", () => {
    cleanupUnused().catch(error => console.error(error));
  });
})();
