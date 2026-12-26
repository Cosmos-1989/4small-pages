// Figures and source notes retain their full meaning with JavaScript disabled.
(() => {
  'use strict';
  const radians = Math.PI / 180;
  const clamp = v => Math.min(1, Math.max(-1, v));
  const fixed = (value, digits = 2) => String(Number(value.toFixed(digits)));
  const width = 420;
  const field = 'xmlns="http://www.w3.org/2000/svg" role="img"';
  const find = id => document.querySelector('.note-article .fig img[src*="/'+id+'.svg"]');
  function panel(figure, id, name, body) {
    const node = document.createElement('details');
    node.className = 'sky-panel';
    node.id = id;
    node.innerHTML = '<summary>'+name+'</summary><div class="sky-inner">'+body+'</div>';
    figure.closest('figure').after(node);
    return selector=>node.querySelector(selector);
  }
  function presets(items) {
    return '<div class="sky-presets">'+items.map(([val,name])=>
      '<button type="button" data-angle="'+val+'">'+name+'</button>').join('')+'</div>';
  }
  function select(group, update) {
    const buttons = group.querySelectorAll('button');
    buttons.forEach(btn=>btn.addEventListener('click',()=>{
      update(+btn.dataset.angle);
    }));
    return value=>buttons.forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.angle)===value));
  }
  function controls(id,name,max,min=0) {
    return '<div class="sky-adjust"><label for="'+id+'">'+name+'</label><span class="sky-value"></span>'+
      '<input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="1"></div>';
  }
  function grid() {
    let lines = '';
    for (const value of [90,45,0,-45,-90]) {
      const y=119-value;
      lines+='<text x="48" text-anchor="end" y="'+(y+5)+'">'+String(value).replace('-','−')+'°</text>'+
        '<path d="M56 '+y+' H403" stroke="'+(value?'#cedce3':'#536b7a')+'"/>';
    }
    for (const hour of [0,6,12,18,24]) {
      const x = 56 + hour*347/24;
      lines+='<path d="M'+x+' 29 V209" stroke="#cedce3" stroke-dasharray="3 4"/>'+
        '<text x="'+x+'" y="230">'+hour+'</text>';
    }
    return lines;
  }
  function solar(figure) {
    const get = panel(figure, 'solar-lab', '改变纬度，比较太阳高度、昼长与正午影长',
      controls('latitude','观测纬度',90,-90) +
      presets([[0,'二分日'],[23.44,'六月至日'],[-23.44,'十二月至日']]) +
      '<svg '+field+' viewBox="0 0 '+width+' 264"><title>太阳高度随地方太阳时的变化</title>'+
      '<rect x="56" y="29" width="347" height="180" fill="#eff4fa"/>'+
      '<rect data-day y="29" height="180" fill="#fff2d6"/>'+grid()+
      '<text x="56" y="17" text-anchor="start">太阳高度</text>'+
      '<text x="229" y="256">地方太阳时（时）</text>'+
      '<path data-line fill="none" stroke="#12695e" stroke-width="2.5" stroke-linejoin="round"/>'+
      '<circle data-sun cx="229.5" r="4.5" fill="#bd610f" stroke="white" stroke-width="1.2"/></svg>'+
      '<div class="sky-results" role="status"></div>'+
      '<small>浅黄色表示太阳中心在地平线以上的时段，蓝灰色表示其余时段。取一日内太阳赤纬不变，按理想水平面和一米竖杆计算，忽略地形、折射和日面大小。</small>');
    const slider = get('input');
    slider.value = figure.src.includes('note-geo2')?'30':'40';
    let delta=0;
    const highlight=select(get('.sky-presets'), val=>{ delta=val; redraw(); });
    function redraw() {
      highlight(delta);
      const lat=slider.valueAsNumber;
      const place = lat===0?'赤道 0°':(lat>0?'北纬':'南纬')+Math.abs(lat)+'°';
      get('.sky-value').textContent = place;
      slider.setAttribute('aria-valuetext',place);
      // sin h = sin φ sin δ + cos φ cos δ cos t. Do not divide by cos φ at the poles.
      const a = Math.sin(lat*radians)*Math.sin(delta*radians);
      const b = Math.cos(lat*radians)*Math.cos(delta*radians);
      const altitude = hour => Math.asin(clamp(a+b*Math.cos((hour-12)*15*radians)))/radians;
      const noon = 90-Math.abs(lat-delta);
      const horizon = Math.abs(lat)===90 && delta===0;
      const duration = horizon || a+b<=1e-12 ? 0 : a-b>=-1e-12 ? 24 : Math.acos(clamp(-a/b))/(7.5*radians);
      const minutes = Math.round(60*duration);
      const day = horizon?'太阳中心全天位于地平线上':
        duration===24?'极昼，昼长 24 小时':duration===0?'极夜，昼长 0 小时':
        '昼长约 '+Math.floor(minutes/60)+' 小时'+(minutes%60?' '+minutes%60+' 分':'');
      const length = noon>0 ? 1/Math.tan(noon*radians) : NaN;
      const shadow = noon<=0?'无可量取的正午杆影':
        noon===90?'太阳直射，影长为零':
        '杆影'+(Math.abs(lat)===90?'':'向'+(lat>delta?'北':'南'))+'，长约 '+fixed(length)+' 米';
      const line = Array.from({length:289},(_,i)=>
        (i?'L':'M')+fixed(56+347*i/288)+' '+fixed(119-altitude(i/12))).join('');
      get('[data-line]').setAttribute('d',line);
      get('[data-sun]').setAttribute('cy',119-noon);
      get('[data-day]').setAttribute('x',56+347*(24-duration)/48);
      get('[data-day]').setAttribute('width',347*duration/24);
      const summary = '太阳赤纬 '+fixed(delta)+'°，正午高度 '+fixed(noon)+'°。'+day+'。'+shadow+'。';
      const pole = Math.abs(lat)===90 ? '极点上高度整日不变，横轴按选定的参考子午线计时。':'';
      get('.sky-results').textContent = summary+pole;
      get('svg').setAttribute('aria-label',place+'，'+summary+pole);
    }
    slider.addEventListener('input',redraw);
    redraw();
  }

  function lunar(figure) {
    const get = panel(figure, 'lunar-lab', '改变日月黄经差，观察月相盈亏',
      controls('elongation','月球黄经减太阳黄经',360)+
      presets([[0,'朔'],[90,'上弦'],[180,'望'],[270,'下弦']])+
      '<svg '+field+' viewBox="0 0 420 234"><title>月球相对太阳的位置与所见月相</title>'+
      '<circle cx="102" cy="108" r="76" fill="none" stroke="#71899a" stroke-dasharray="4 5"/>'+
      '<path d="M102 32 A76 76 0 0 0 50 52" fill="none" stroke="#235977" stroke-width="2"/>'+
      '<path d="M60 51 L46 56 L51 43 L53 49 Z" fill="#235977"/>'+
      '<path d="M234 108H106 M234 82H195 M234 134H195" stroke="#ab650d" stroke-width="1.5"/>'+
      '<path d="M200 104l-10 4 10 4 M200 78l-10 4 10 4 M200 130l-10 4 10 4" fill="#ab650d"/>'+
      '<text x="216" y="65" fill="#995311">阳光</text>'+
      '<path data-ray stroke="#12695e" stroke-width="2"/>'+
      '<circle cx="102" cy="108" r="18" fill="#366782"/><text x="102" y="113" fill="white">地</text>'+
      '<g data-orbit><circle r="12" fill="#40586b"/><path d="M0 -12 A12 12 0 0 1 0 12Z" fill="#ffe5a1"/>'+
      '<circle r="12" fill="none" stroke="#425569"/></g>'+
      '<circle cx="331" cy="108" r="74" fill="#40586b"/>'+
      '<path data-lit fill="#ffe5a1"/><circle cx="331" cy="108" r="74" fill="none" stroke="#425569"/>'+
      '<text x="102" y="218">从黄道北侧看</text><text x="331" y="218">从地球看</text></svg>'+
      '<div class="sky-results" role="status"></div>'+
      '<small>取月球轨道与黄道共面，按平行光照明绘制。月相图取黄道北方朝上，右方为西。天体大小和距离未按比例绘制，忽略日月食和地球照。</small>');
    const slider=get('input');
    slider.value='45';
    const highlight=select(get('.sky-presets'), val=>{ slider.value=val; redraw(); });
    function redraw() {
      const angle=slider.valueAsNumber;
      const c=Math.cos(angle*radians), s=Math.sin(angle*radians);
      const x=fixed(102+76*c), y=fixed(108-76*s);
      const area=fixed((1-c)*50, 3);
      highlight(angle);
      const pos = angle%360;
      const phase = pos===0?'朔':pos<90?'盈蛾眉月':pos===90?'上弦月':
        pos<180?'盈凸月':pos===180?'望':pos<270?'亏凸月':pos===270?'下弦月':'残月';
      get('.sky-value').textContent=angle+'°';
      slider.setAttribute('aria-valuetext',angle+'°，'+phase);
      get('[data-orbit]').setAttribute('transform','translate('+x+' '+y+')');
      get('[data-ray]').setAttribute('d','M102 108 L'+x+' '+y);
      // In orthographic projection the terminator is half an ellipse.
      const right = angle<=180;
      const rim = 'M331 34 A74 74 0 0 '+Number(right)+' 331 182 ';
      const edge = 'A'+fixed(74*Math.abs(c),4)+' 74 0 0 '+Number((c<0)===right)+' 331 34 Z';
      get('[data-lit]').setAttribute('d',pos===0?'':rim+edge);
      const text = phase+'。日月角距 '+Math.min(angle,360-angle)+'°，月面亮区约占视圆面面积的 '+area+'%。';
      get('.sky-results').textContent = text;
      get('svg').setAttribute('aria-label','日月黄经差 '+angle+'°。'+text);
    }
    slider.addEventListener('input',redraw);
    redraw();
  }
  const sun = find('note-geo2-solar-lunar') || find('geo-solar-year') || find('geo-shadow');
  const moon = find('evening-crescent') || find('geo-phases');
  if (sun) solar(sun);
  if (moon) lunar(moon);
})();
