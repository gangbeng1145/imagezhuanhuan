/* ===== 图片格式转换器 核心逻辑 ===== */
(function(){
  // ---------- 元素 ----------
  const uploadZone = document.getElementById('uploadZone');
  const fileInput = document.getElementById('fileInput');
  const sampleBtn = document.getElementById('sampleBtn');
  const workspace = document.getElementById('workspace');
  const srcImg = document.getElementById('srcImg');
  const outImg = document.getElementById('outImg');
  const srcName = document.getElementById('srcName');
  const srcInfo = document.getElementById('srcInfo');
  const outName = document.getElementById('outName');
  const outInfo = document.getElementById('outInfo');
  const fmtSelect = document.getElementById('fmtSelect');
  const qualityWrap = document.getElementById('qualityWrap');
  const qualityInput = document.getElementById('qualityInput');
  const sizeWrap = document.getElementById('sizeWrap');
  const widthInput = document.getElementById('widthInput');
  const heightInput = document.getElementById('heightInput');
  const keepRatio = document.getElementById('keepRatio');
  const convertBtn = document.getElementById('convertBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const resetBtn = document.getElementById('resetBtn');
  const themeBtn = document.getElementById('themeBtn');

  // ---------- 国际化 i18n ----------
  const LANG = {
    zh: {
      title:'图片格式转换器', subtitle:'支持 PNG / JPG / WEBP / GIF / ICO / BMP 互转',
      drop:'拖拽图片到这里，或点击选择', dropHint:'支持 PNG、JPG/JPEG、WEBP、GIF、ICO、BMP 等格式互转 · 全程本地处理，不上传',
      chooseBtn:'📂 选择图片', sampleBtn:'✨ 使用示例图',
      convertTo:'转换为：', quality:'质量', size:'尺寸', keepRatio:'锁定比例',
      reset:'↺ 重置', convert:'⚙ 转换',
      original:'原图', result:'结果', waiting:'等待加载…', clickConvert:'点击"转换"生成',
      zoomHint:'滚轮可缩放', srcInfo:'原图信息', outInfo:'转换信息', download:'⬇ 下载',
      footer:'图片格式转换器 · 纯本地处理，图片不会上传到任何服务器',
      themeLight:'☀️ 浅色模式', themeDark:'🌙 深色模式', langBtn:'🌐 EN',
      fileLoadFail:'图片加载失败', fileReadFail:'文件读取失败',
      dragHint:'请拖入图片文件', sampleFail:'示例图加载失败',
      convertFail:'转换失败', noConvert:'请先转换',
      downloaded:'已下载：', sampleImg:'示例图片',
    },
    en: {
      title:'Image Converter', subtitle:'Convert PNG / JPG / WEBP / GIF / ICO / BMP',
      drop:'Drop image here, or click to select', dropHint:'Supports PNG, JPG/JPEG, WEBP, GIF, ICO, BMP · All processed locally, never uploaded',
      chooseBtn:'📂 Choose Image', sampleBtn:'✨ Try Sample',
      convertTo:'Convert to:', quality:'Quality', size:'Size', keepRatio:'Lock Ratio',
      reset:'↺ Reset', convert:'⚙ Convert',
      original:'Original', result:'Result', waiting:'Loading…', clickConvert:'Click "Convert" to generate',
      zoomHint:'Scroll to zoom', srcInfo:'Original Info', outInfo:'Converted Info', download:'⬇ Download',
      footer:'Image Converter · Local processing only, images are never uploaded',
      themeLight:'☀️ Light Mode', themeDark:'🌙 Dark Mode', langBtn:'🌐 中文',
      fileLoadFail:'Failed to load image', fileReadFail:'Failed to read file',
      dragHint:'Please drop an image file', sampleFail:'Failed to load sample',
      convertFail:'Conversion failed', noConvert:'Convert first',
      downloaded:'Downloaded: ', sampleImg:'Sample Image',
    }
  };
  let lang = 'zh';
  try{ lang = localStorage.getItem('imgconv-lang') || 'zh'; }catch(e){ lang='zh'; }
  function t(key){ return (LANG[lang] && LANG[lang][key]) || key; }
  function applyLang(){
    try{
      document.querySelectorAll('[data-i18n]').forEach(el=>{
        const k = el.getAttribute('data-i18n');
        el.textContent = t(k);
      });
      const lb = document.getElementById('langBtn');
      if(lb) lb.textContent = t('langBtn');
      document.documentElement.lang = lang==='zh' ? 'zh-CN' : 'en';
      updateThemeIcon();
    }catch(e){}
  }
  function initLang(){
    const lb = document.getElementById('langBtn');
    if(!lb) return;
    lb.textContent = t('langBtn');
    lb.addEventListener('click', ()=>{
      lang = lang==='zh' ? 'en' : 'zh';
      try{ localStorage.setItem('imgconv-lang', lang); }catch(e){}
      applyLang();
    });
  }

  // 状态
  let state = {
    file: null,        // 原始文件
    img: null,         // 加载的图片对象
    dataUrl: null,     // 原始 dataURL
    outBlob: null,     // 转换结果
    outUrl: null,      // 结果 URL
    format: 'png',     // 目标格式
    zoom: 100,         // 预览缩放
    quality: 0.9,
    width: 0, height: 0,
    origRatio: 1,
  };

  // ---------- 主题切换 ----------
  function initTheme(){
    let saved='';
    try{ saved = localStorage.getItem('imgconv-theme') || ''; }catch(e){}
    if(saved==='dark') document.body.classList.add('dark');
    updateThemeIcon();
  }
  function updateThemeIcon(){
    if(!themeBtn) return;
    const dark = document.body.classList.contains('dark');
    themeBtn.innerHTML = dark ? t('themeDark') : t('themeLight');
  }
  if(themeBtn) themeBtn.addEventListener('click', ()=>{
    document.body.classList.toggle('dark');
    try{ localStorage.setItem('imgconv-theme', document.body.classList.contains('dark')?'dark':'light'); }catch(e){}
    updateThemeIcon();
  });

  // ---------- 工具 ----------
  function toast(msg){
    const el = document.getElementById('toast');
    if(!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._h); el._h = setTimeout(()=>el.classList.remove('show'), 2200);
  }
  function showImg(img, ph, show){
    img.style.display = show ? 'block' : 'none';
    if(ph) ph.style.display = show ? 'none' : 'block';
  }
  function formatBytes(b){
    if(b<1024) return b+' B';
    if(b<1048576) return (b/1024).toFixed(1)+' KB';
    return (b/1048576).toFixed(2)+' MB';
  }
  function extOf(name){ return (name.split('.').pop()||'').toLowerCase(); }
  function baseName(name){ return name.replace(/\.[^.]+$/,''); }
  function canvasToBlob(canvas, fmt, quality){
    return new Promise((res,rej)=>{
      canvas.toBlob(b=> b?res(b):rej(new Error('转换失败')), fmt, quality);
    });
  }

  // ---------- 加载图片 ----------
  function loadFile(file){
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = ()=>{
        state.file = file; state.img = img; state.dataUrl = e.target.result;
        state.width = img.naturalWidth; state.height = img.naturalHeight;
        state.origRatio = img.naturalWidth/img.naturalHeight;
        srcImg.src = e.target.result;
        showImg(srcImg, document.getElementById('srcPh'), true);
        showImg(outImg, document.getElementById('outPh'), false);
        srcName.textContent = file.name;
        srcInfo.textContent = img.naturalWidth+'×'+img.naturalHeight+' · '+formatBytes(file.size);
        outName.textContent = '—'; outInfo.textContent = t('clickConvert');
        widthInput.value = img.naturalWidth; heightInput.value = img.naturalHeight;
        // 建议格式
        const ext = extOf(file.name);
        const map = {jpg:'jpeg', jpeg:'jpeg', png:'png', webp:'webp', gif:'gif', bmp:'bmp', ico:'ico'};
        fmtSelect.value = map[ext] || 'png';
        showQuality(fmtSelect.value);
        workspace.classList.add('show');
        uploadZone.style.display='none';
        resetZoom(); autoConvert();
      };
      img.onerror = ()=> toast(t('fileLoadFail'));
      img.src = e.target.result;
    };
    reader.onerror = ()=> toast(t('fileReadFail'));
    reader.readAsDataURL(file);
  }

  // ---------- 拖拽 ----------
  ['dragover','dragenter'].forEach(ev=> uploadZone.addEventListener(ev, e=>{
    e.preventDefault(); uploadZone.classList.add('drag');
  }));
  ['dragleave','drop'].forEach(ev=> uploadZone.addEventListener(ev, e=>{
    e.preventDefault(); uploadZone.classList.remove('drag');
  }));
  uploadZone.addEventListener('drop', e=>{
    const f = e.dataTransfer.files[0];
    if(f && f.type.startsWith('image/')) loadFile(f);
    else toast(t('dragHint'));
  });
  uploadZone.addEventListener('click', ()=> fileInput.click());
  fileInput.addEventListener('change', e=>{
    if(e.target.files[0]) loadFile(e.target.files[0]);
  });

  // ---------- 示例图 ----------
  const samples = ['images/demo1.jpg','images/demo2.jpg','images/demo3.gif'];
  let si = 0;
  sampleBtn.addEventListener('click', ()=>{
    // 用 Image 对象直接加载，避免 file:// 下 fetch 被 CORS 阻止
    const path = samples[si];
    const img = new Image();
    img.onload = ()=>{
      const ext = path.split('.').pop();
      fetch(path).then(r=>r.blob()).then(b=>{
        loadFile(new File([b], t('sampleImg')+(si+1)+'.'+ext, {type:'image/'+ext}));
      }).catch(()=>{
        // fetch 失败时用 canvas 转 blob 兜底
        try{
          const c=document.createElement('canvas');
          c.width=img.naturalWidth; c.height=img.naturalHeight;
          c.getContext('2d').drawImage(img,0,0);
          c.toBlob(b=> loadFile(new File([b],t('sampleImg')+(si+1)+'.'+ext, {type:b.type})), 'image/'+(ext==='gif'?'png':ext));
        }catch(e){ toast(t('sampleFail')); }
      });
      si = (si+1)%samples.length;
    };
    img.onerror = ()=> toast(t('sampleFail'));
    img.src = path;
  });

  // ---------- 格式/质量/尺寸 ----------
  fmtSelect.addEventListener('change', ()=>{
    showQuality(fmtSelect.value);
    autoConvert();
  });
  qualityInput.addEventListener('input', ()=>{
    state.quality = qualityInput.value/100;
    document.getElementById('qualityVal').textContent = qualityInput.value+'%';
    autoConvert();
  });
  function showQuality(fmt){
    const lossy = ['jpeg','webp'];
    qualityWrap.style.display = lossy.includes(fmt) ? 'flex' : 'none';
    sizeWrap.style.display = 'flex';
  }
  // 尺寸联动
  widthInput.addEventListener('input', ()=>{
    if(keepRatio.checked && state.origRatio){
      heightInput.value = Math.round(widthInput.value / state.origRatio);
    }
    autoConvert();
  });
  heightInput.addEventListener('input', ()=>{
    if(keepRatio.checked && state.origRatio){
      widthInput.value = Math.round(heightInput.value * state.origRatio);
    }
    autoConvert();
  });
  keepRatio.addEventListener('change', ()=> autoConvert());

  // ---------- 转换 ----------
  function autoConvert(){
    if(!state.img) return;
    const fmt = fmtSelect.value;
    const w = Math.max(1, parseInt(widthInput.value)||state.img.naturalWidth);
    const h = Math.max(1, parseInt(heightInput.value)||state.img.naturalHeight);
    state.width = w; state.height = h;

    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    // ICO 通常需要透明背景，用方形；其他用透明或白底
    if(fmt==='jpeg'){ ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,w,h); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.img, 0, 0, w, h);

    const mimeMap = {png:'image/png', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif', bmp:'image/bmp', ico:'image/x-icon'};
    const mime = mimeMap[fmt] || 'image/png';
    const q = (fmt==='jpeg'||fmt==='webp') ? state.quality : undefined;

    canvasToBlob(canvas, mime, q).then(blob=>{
      state.outBlob = blob;
      if(state.outUrl) URL.revokeObjectURL(state.outUrl);
      state.outUrl = URL.createObjectURL(blob);
      outImg.src = state.outUrl;
      showImg(outImg, document.getElementById('outPh'), true);
      outName.textContent = baseName(state.file.name)+'.'+fmt;
      outInfo.textContent = w+'×'+h+' · '+formatBytes(blob.size);
      updateZoom();
    }).catch(()=> toast(t('convertFail')));
  }
  convertBtn.addEventListener('click', autoConvert);

  // ---------- 下载 ----------
  downloadBtn.addEventListener('click', ()=>{
    if(!state.outBlob){ toast(t('noConvert')); return; }
    const fmt = fmtSelect.value;
    const name = baseName(state.file.name)+'.'+fmt;
    const a = document.createElement('a');
    a.href = state.outUrl; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    toast(t('downloaded')+name);
  });

  resetBtn.addEventListener('click', ()=>{
    // 重置尺寸为原图
    if(state.img){
      widthInput.value = state.img.naturalWidth;
      heightInput.value = state.img.naturalHeight;
      state.origRatio = state.img.naturalWidth/state.img.naturalHeight;
      autoConvert();
      resetZoom();
    }
  });

  // ---------- 预览缩放 ----------
  function resetZoom(){ setZoom(100); }
  function setZoom(v){
    // 可缩小可放大，放大上限400%，缩小下限20%
    state.zoom = Math.max(20, Math.min(400, v));
    document.getElementById('zoomPct').textContent = state.zoom+'%';
    document.getElementById('zoomRange').value = state.zoom;
    updateZoom();
  }
  function updateZoom(){
    if(state.img){
      const src = state.img.naturalWidth * (state.zoom/100);
      srcImg.style.width = Math.round(src)+'px';
      srcImg.style.height = 'auto';
    }
    if(state.outBlob){
      outImg.style.width = Math.round(state.width * (state.zoom/100))+'px';
      outImg.style.height = 'auto';
    }
  }
  document.getElementById('zoomIn').addEventListener('click', ()=> setZoom(state.zoom+20));
  document.getElementById('zoomOut').addEventListener('click', ()=> setZoom(state.zoom-20));
  document.getElementById('zoomRange').addEventListener('input', e=> setZoom(parseInt(e.target.value)));

  // 滚轮缩放
  document.querySelectorAll('.viewport').forEach(vp=>{
    vp.addEventListener('wheel', e=>{
      if(!state.img) return;
      e.preventDefault();
      const delta = e.deltaY<0 ? 10 : -10;
      setZoom(state.zoom+delta);
    }, {passive:false});
  });

  // ---------- 初始化 ----------
  initLang();
  applyLang();
  initTheme();
})();
