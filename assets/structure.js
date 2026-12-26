// Optional, offline orthographic views of experimentally determined structures.
// Static figures, descriptions and source references do not depend on this viewer.
(() => {
  'use strict';
  if (!window.HTMLDialogElement?.prototype.showModal ||
      !window.ResizeObserver || !document.createElement('canvas').getContext('2d')) return;
  const dirs = {ArrowRight:[1,0], ArrowLeft:[-1,0], ArrowUp:[0,-1], ArrowDown:[0,1]};
  const identity = [[1,0,0],[0,1,0],[0,0,1]];
  const rightAngle = [[1,0,0],[0,0,-1],[0,1,0]];
  function mix(a, c, b, s) {
    return a.map((x,i)=>c*x+s*b[i]);
  }
  function turn([x,y,z], dx, dy) {
    const a = mix(x, Math.cos(dx), z, Math.sin(dx));
    const b = mix(z, Math.cos(dx), x,-Math.sin(dx));
    return [a, mix(y, Math.cos(dy), b,-Math.sin(dy)), mix(b, Math.cos(dy), y, Math.sin(dy))];
  }
  function tint(hex, fraction) {
    const f = Math.max(0,Math.min(.7, fraction));
    const parts = [1,3,5].map(i=>Math.round(f*255 + (1-f)*parseInt(hex.slice(i,i+2),16)));
    return 'rgb('+parts.join(',')+')';
  }

  function viewer(data, button) {
    const dialog = document.createElement('dialog');
    dialog.className = 'plate-dialog structure';
    dialog.setAttribute('aria-labelledby', 'structure-title');
    dialog.innerHTML =
      '<header><h2 id="structure-title"></h2><button data-close type="button">关闭</button></header>' +
      '<div class="structure-views"><button data-first type="button"></button>' +
      '<button data-second type="button"></button><button data-reduce aria-label="缩小模型" type="button">−</button>' +
      '<button data-enlarge aria-label="放大模型" type="button">＋</button>' +
      '<button data-reset type="button">复位</button></div>' +
      '<div class="structure-frame"><canvas tabindex="0" role="img" aria-describedby="structure-desc structure-help"></canvas>' +
      '<div class="structure-scale" aria-hidden="true"><span></span></div></div>' +
      '<div class="structure-legend" role="group" aria-label="显示的结构"></div>' +
      '<div class="structure-notes"><span id="structure-desc"></span>' +
      '<span id="structure-help">拖动或用方向键旋转，可用加减键缩放。按 Home 复位。</span></div>';
    document.body.append(dialog);
    const find = s=>dialog.querySelector(s);
    find('h2').textContent = data.title + ' · PDB ' + data.pdb;
    const canvas = find('canvas'), ctx = canvas.getContext('2d');
    canvas.setAttribute('aria-label', '可旋转的'+data.title+'模型');
    find('#structure-desc').textContent = data.info;
    const first = find('[data-first]'), second = find('[data-second]');
    first.textContent = data.views[0];
    second.textContent = data.views[1];
    const visible = data.colors.map(([label,color],i) => {
      const control = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      input.style.accentColor = color;
      const name = data.pdb === '1BNA' && i < 2 ? label+' 骨架' : label;
      control.append(input, document.createTextNode(name));
      find('.structure-legend').append(control);
      input.addEventListener('change',()=>{
        if (!visible.some(box=>box.checked)) input.checked = true;
        schedule();
      });
      return input;
    });
    const colors = data.colors.map(([,hex])=> Array.from({length:101},(_,i)=>tint(hex, i/100)));
    const radius = Math.max(...data.points.map(p=>Math.hypot(...p)));
    let basis = identity, zoom = 1, pointer, request;
    const p = data.points.map(()=>[0,0,0]);
    // Rounded coordinates can share a projected depth. Resolve ties in source order
    // so reset shows exactly the same overlap after an arbitrary rotation.
    const shapes = data.shapes.map(([g,w,...ids],index)=>({g,w,ids,index,z:0}));
    const scale = find('.structure-scale');
    const more = find('[data-enlarge]'), less = find('[data-reduce]');
    function schedule() {
      if (!request && dialog.open) request = requestAnimationFrame(paint);
    }
    function paint() {
      request = 0;
      if (!dialog.open) return;
      const {clientWidth:w,clientHeight:h} = canvas;
      if (!w || !h) return;
      const dpr = Math.min(3, devicePixelRatio || 1);
      const cw = Math.round(w*dpr), ch = Math.round(h*dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.lineJoin = ctx.lineCap = 'round';
      // Orthographic projection, coordinates in Å. Keep a common scale as it turns.
      const factor = zoom * (Math.min(w,h)-22)/(2*radius);
      const length = data.unit * (factor*10*data.unit > w*.46 ? .5 : 1);
      scale.style.width = (factor*length*10)+'px';
      scale.firstElementChild.textContent = length+' 纳米';
      let extent = 1;
      data.points.forEach(([x,y,z],i)=>{
        basis.forEach(([a,b,c],axis)=>{p[i][axis] = a*x+b*y+c*z;});
        p[i][0] = w/2 + factor*p[i][0];
        p[i][1] = h/2 - factor*p[i][1];
        extent = Math.max(extent,Math.abs(p[i][2]));
      });
      for (const shape of shapes) {
        let total=0;
        for (const id of shape.ids) total+=p[id][2];
        shape.z = total/shape.ids.length;
      }
      const normal = Math.max(.75, factor*.14);
      const dash = [Math.max(1.25,factor*.27),Math.max(2, factor*.36)];
      for (const {g,w:width,ids,z} of shapes.sort((a,b)=>a.z-b.z || a.index-b.index)) {
        if (!visible[g].checked) continue;
        const shade = Math.max(0,Math.round(26 - 34*z/extent));
        if (ids.length === 1) {
          const [x,y] = p[ids[0]];
          ctx.fillStyle = colors[g][shade];
          ctx.beginPath();
          ctx.arc(x,y,Math.max(.8,width*factor/2),0,2*Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = .55;
          ctx.stroke();
          continue;
        }
        ctx.strokeStyle = colors[g][shade];
        ctx.lineWidth = width ? Math.max(.7,Math.abs(width)*factor) : normal;
        if (width<0) ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(p[ids[0]][0],p[ids[0]][1]);
        for (let k=1;k<ids.length;k++) ctx.lineTo(p[ids[k]][0],p[ids[k]][1]);
        if (width===0) {
          ctx.closePath();
          ctx.fillStyle = colors[g][shade+26];
          ctx.fill();
        }
        ctx.stroke();
        if (width<0) ctx.setLineDash([]);
      }
      first.setAttribute('aria-pressed', String(basis===identity));
      second.setAttribute('aria-pressed', String(basis===rightAngle));
      more.disabled = zoom>=2.5;
      less.disabled = zoom<=.75;
    }
    function setZoom(v) {
      zoom = Math.max(.75, Math.min(2.5, v));
      schedule();
    }
    function reset() {
      basis = identity;
      for (const box of visible) box.checked = true;
      setZoom(1);
    }
    function stop() { pointer = null; canvas.classList.remove('turning'); }
    more.onclick = ()=>setZoom(zoom+.25);
    less.onclick = ()=>setZoom(zoom-.25);
    first.onclick = ()=>{basis=identity; schedule();};
    second.onclick = ()=>{basis=rightAngle; schedule();};
    find('[data-reset]').onclick = reset;
    find('[data-close]').onclick = ()=>dialog.close();
    canvas.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary) return;
      canvas.focus({preventScroll:true});
      canvas.setPointerCapture(e.pointerId);
      pointer = {id:e.pointerId,x:e.clientX,y:e.clientY};
      canvas.classList.add('turning');
    });
    canvas.addEventListener('pointermove',e=>{
      if (!pointer || e.pointerId!==pointer.id) return;
      const k = Math.PI / Math.min(canvas.clientWidth, canvas.clientHeight);
      basis = turn(basis, k*(e.clientX-pointer.x), k*(e.clientY-pointer.y));
      pointer.x=e.clientX; pointer.y=e.clientY;
      schedule();
    });
    canvas.addEventListener('lostpointercapture',stop);
    canvas.addEventListener('keydown',e=>{
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (Object.hasOwn(dirs,e.key)) {
        const [x,y] = dirs[e.key];
        basis = turn(basis,x*Math.PI/12,y*Math.PI/12);
        schedule();
      } else if (e.key==='Home') reset();
      else if (e.key==='+' || e.key==='=') setZoom(zoom+.25);
      else if (e.key==='-') setZoom(zoom-.25);
      else return;
      e.preventDefault();
    });
    const observer = new ResizeObserver(schedule);
    dialog.addEventListener('close',()=>{
      stop();
      observer.disconnect();
      button.focus({preventScroll:true});
      dialog.remove();
    },{once:true});
    dialog.showModal();
    observer.observe(canvas);
    paint();
    canvas.focus({preventScroll:true});
  }
  document.addEventListener('small4:structure',event=>{
    const data = event.detail;
    const picture = document.querySelector('.note-article .fig img[src*="/'+data.name+'.svg"]');
    if (!picture) return;
    const link = picture.closest('.fig').querySelector('.fig-open');
    if (!link) return;
    const button = document.createElement('button');
    button.type='button';
    button.className='btn ghost small structure-open';
    button.textContent='旋转模型';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-label','旋转模型 · '+data.title);
    link.before(button);
    button.addEventListener('click',()=>viewer(data,button));
  });
})();
