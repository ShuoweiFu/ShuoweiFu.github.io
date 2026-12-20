/* Service worker for the DSH Wallpaper Engine demo.
 *
 * Serves browser-cached uploads (IndexedDB database "dsh-we-local") under the
 * virtual prefix `<site>/__local/`:
 *   __local/web/<uploadId>/<path>                     uploaded web wallpaper files
 *   __local/package/<uploadId>/wwgl/manifest?id=...   scene manifest + entry table
 *   __local/package/<uploadId>/wwgl/entry?id=&path=   one scene package entry slice
 *
 * Uploaded files never leave the local machine; this worker only reads the
 * IndexedDB stores written by the page.
 */
const DB_NAME = "dsh-we-local";
const DB_VERSION = 1;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm"
};

function mimeFor(name) {
  const lower = String(name).toLowerCase();
  const dot = lower.lastIndexOf(".");
  return (dot >= 0 && MIME[lower.slice(dot)]) || "application/octet-stream";
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("uploads")) db.createObjectStore("uploads");
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
      if (!db.objectStoreNames.contains("packages")) db.createObjectStore("packages");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("idb open failed"));
  });
}

function idbGet(store, key) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const request = tx.objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("idb get failed"));
  }));
}

async function findFileKey(id, wantedLower) {
  const exact = await idbGet("files", `${id}::${wantedLower}`);
  if (exact) return exact;
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction("files", "readonly");
    const prefix = `${id}::`;
    const request = tx.objectStore("files").openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(null);
        return;
      }
      const key = String(cursor.key);
      if (key.startsWith(prefix) && key.slice(prefix.length).toLowerCase() === wantedLower) {
        resolve(cursor.value || null);
        return;
      }
      cursor.continue();
    };
    request.onerror = () => resolve(null);
  });
}

const SHIM = `<script>(function(){
  function makeStore(){var m=new Map();return{getItem:function(k){k=String(k);return m.has(k)?m.get(k):null;},setItem:function(k,v){m.set(String(k),String(v));},removeItem:function(k){m.delete(String(k));},clear:function(){m.clear();},key:function(i){var k=Array.from(m.keys());return i<k.length?k[i]:null;},get length(){return m.size;}};}
  var local=makeStore(),session=makeStore();
  try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return local;}});}catch(e){}
  try{Object.defineProperty(window,'sessionStorage',{configurable:true,get:function(){return session;}});}catch(e){}
  // ---- Wallpaper Engine runtime API (audio + properties) ----
  var audioListeners=[];
  var BINS=128;
  var spectrum=new Array(BINS).fill(0);
  var realAudio=false;
  window.wallpaperRegisterAudioListener=function(cb){
    if(typeof cb!=='function') return;
    audioListeners.push(cb);
    try{parent.postMessage({__lg:'frame',kind:'audio',text:'listener registered'},'*');}catch(e){}
  };
  window.wallpaperRegisterMediaPlaybackListener=function(cb){ if(typeof cb==='function') callbackSafe(cb,{state:0}); };
  function callbackSafe(cb,value){ try{cb(value);}catch(e){} }
  window.wallpaperRegisterMediaThumbnailListener=function(){};
  window.wallpaperRegisterMediaStatusListener=function(){};
  window.wallpaperRegisterMediaPropertiesListener=function(){};
  window.wallpaperRequestRandomFileForProperty=function(){return null;};
  var propDefaults=(window.__lgPropDefaults&&typeof window.__lgPropDefaults==='object')?window.__lgPropDefaults:{};
  var propOverrides={};
  function propMap(){var out={};for(var k in propDefaults)out[k]={value:propDefaults[k]};for(var o in propOverrides)out[o]={value:propOverrides[o]};return out;}
  window.wallpaperPropertyListener=window.wallpaperPropertyListener||{applyUserProperties:function(){},applyGeneralProperties:function(){},setPaused:function(){}};
  var stub=window.wallpaperPropertyListener;
  var stubApply=stub&&stub.applyUserProperties;
  if(typeof stubApply==='function') stubApply.__lgStub=true;
  function applyProps(){
    var listener=window.wallpaperPropertyListener;
    if(!listener||typeof listener.applyUserProperties!=='function') return false;
    if(listener.applyUserProperties.__lgStub===true) return false;
    try{listener.applyUserProperties(propMap());return true;}catch(e){return false;}
  }
  function retryProps(tries){ if(applyProps()||tries<=0) return; setTimeout(function(){retryProps(tries-1);},120); }
  var lastDispatch=0;
  function dispatch(){
    var now=(window.performance&&performance.now())||0;
    if(now-lastDispatch<4) return;
    lastDispatch=now;
    for(var i=0;i<audioListeners.length;i+=1){ try{audioListeners[i](spectrum);}catch(e){} }
  }
  window.addEventListener('message',function(event){
    var data=event&&event.data;
    if(!data) return;
    if(data.__lg==='props'){
      propOverrides=(data.props&&typeof data.props==='object')?data.props:{};
      if(!applyProps()) retryProps(8);
      return;
    }
    if(data.__lg==='audio'&&Array.isArray(data.bins)&&data.bins.length){
      spectrum=data.bins.slice(0,BINS).map(function(v){return Math.max(0,Math.min(1,Number(v)||0));});
      while(spectrum.length<BINS) spectrum.push(0);
      realAudio=true;
      dispatch();
    }
  });
  var startedAt=(window.performance&&performance.now())||0;
  function synth(){
    var t=(((window.performance&&performance.now())||0)-startedAt)/1000;
    for(var i=0;i<BINS;i+=1){
      var band=i/BINS;
      var decay=Math.pow(1-band,1.4);
      var wave=0.5+0.5*Math.sin(t*1.9-i*0.19);
      var breathe=0.6+0.4*Math.sin(t*0.7);
      spectrum[i]=Math.max(0,Math.min(1,decay*wave*breathe));
    }
  }
  setInterval(function(){ if(!audioListeners.length||realAudio) return; synth(); dispatch(); },16);
  setTimeout(function(){ retryProps(12); },0);
  window.addEventListener('load',function(){ setTimeout(function(){ retryProps(4); },60); });
  function reportSurface(){
    try{
      var c=getComputedStyle(document.body).backgroundColor;
      if(c&&c!=='transparent'&&c!=='rgba(0, 0, 0, 0)') parent.postMessage({__lg:'frame',kind:'surface',text:c},'*');
    }catch(e){}
  }
  setTimeout(reportSurface,400);
  window.addEventListener('load',function(){ setTimeout(reportSurface,200); });
  window.__lgSandbox={storage:'memory',origin:location.origin};
})();<\/script>`;

function injectShim(html, defaults) {
  const seed = defaults && Object.keys(defaults).length
    ? `<script>window.__lgPropDefaults=${JSON.stringify(defaults).replace(/</g, "\u003c")};<\/script>`
    : "";
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, seed + SHIM + "</head>");
  return seed + SHIM + html;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function handleLocal(url) {
  const scopePath = new URL(self.registration.scope).pathname;
  const rest = decodeURIComponent(url.pathname.slice(scopePath.length));
  if (!rest.startsWith("__local/")) return null;

  // Web wallpaper file: __local/web/<id>/<path>
  if (rest.startsWith("__local/web/")) {
    const tail = rest.slice("__local/web/".length);
    const slash = tail.indexOf("/");
    const id = slash < 0 ? tail : tail.slice(0, slash);
    let rel = slash < 0 ? "" : tail.slice(slash + 1);
    if (!rel || rel.endsWith("/")) rel += "index.html";
    const stored = await idbGet("files", `${id}::${rel}`);
    if (!stored || !stored.blob) return new Response("not found", { status: 404 });
    const type = stored.type || mimeFor(rel);
    if (/^text\/html/i.test(type)) {
      let defaults = {};
      try {
        const upload = await idbGet("uploads", id);
        if (upload && Array.isArray(upload.webProps)) {
          for (const prop of upload.webProps) {
            if (prop && prop.type !== "text") defaults[prop.key] = prop.value;
          }
        }
      } catch (error) {}
      const html = injectShim(await stored.blob.text(), defaults);
      return new Response(html, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-we-local": "1" }
      });
    }
    return new Response(stored.blob, {
      status: 200,
      headers: { "content-type": type, "content-length": String(stored.blob.size), "cache-control": "no-store", "x-content-type-options": "nosniff", "x-we-local": "1" }
    });
  }

  // Scene package: __local/package/<id>/wwgl/manifest or /entry
  if (rest.startsWith("__local/package/")) {
    const tail = rest.slice("__local/package/".length);
    const slash = tail.indexOf("/");
    if (slash < 0) return new Response("not found", { status: 404 });
    const id = tail.slice(0, slash);
    const api = tail.slice(slash + 1);
    const record = await idbGet("packages", id);
    if (!record) return new Response("package not found", { status: 404 });
    if (api === "wwgl/manifest") {
      let scene = {};
      try {
        scene = JSON.parse(record.sceneJson || "{}");
      } catch (error) {
        return jsonResponse({ ok: false, error: "scene.json is not valid JSON" });
      }
      return jsonResponse({
        ok: true,
        id,
        title: record.title || "",
        scene,
        entries: (record.entries || []).map((entry) => ({
          path: entry.name,
          size: entry.size,
          type: mimeFor(entry.name)
        }))
      });
    }
    if (api === "wwgl/entry") {
      const wanted = String(url.searchParams.get("path") || "").replace(/^\/+/, "").toLowerCase();
      const offsetParam = url.searchParams.get("offset");
      const lengthParam = url.searchParams.get("length");
      if (record.kind === "pkg") {
        const entry = (record.entries || []).find((item) => String(item.name).toLowerCase() === wanted);
        if (!entry) return new Response("entry not found", { status: 404 });
        const stored = await idbGet("files", record.blobKey);
        if (!stored || !stored.blob) return new Response("package blob missing", { status: 404 });
        const start = Math.max(0, Math.min(entry.size, Number(offsetParam) || 0));
        let length = entry.size - start;
        if (lengthParam !== null) length = Math.max(0, Math.min(length, Number(lengthParam) || 0));
        const base = record.dataStart + entry.offset + start;
        const buffer = await stored.blob.slice(base, base + length).arrayBuffer();
        return new Response(buffer, {
          status: 200,
          headers: {
            "content-type": mimeFor(entry.name),
            "content-length": String(buffer.byteLength),
            "cache-control": "no-store",
            "x-wwgl-name": encodeURIComponent(entry.name)
          }
        });
      }
      // Loose scene folder: file key is `${id}::${relative path}` (case-insensitive lookup)
      const stored = await findFileKey(id, wanted);
      if (!stored || !stored.blob) return new Response("entry not found", { status: 404 });
      const start = Math.max(0, Number(offsetParam) || 0);
      let length = stored.blob.size - start;
      if (lengthParam !== null) length = Math.max(0, Math.min(length, Number(lengthParam) || 0));
      const buffer = await stored.blob.slice(start, start + length).arrayBuffer();
      return new Response(buffer, {
        status: 200,
        headers: {
          "content-type": mimeFor(wanted, stored.type),
          "content-length": String(buffer.byteLength),
          "cache-control": "no-store"
        }
      });
    }
  }
  return new Response("not found", { status: 404 });
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath + "__local/")) return;
  event.respondWith(
    handleLocal(url).catch((error) => new Response(String(error && error.message ? error.message : error), { status: 500 }))
  );
});
