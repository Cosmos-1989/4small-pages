// Local worked examples. All source tables, observations and arguments remain in the HTML.
(() => {
  'use strict';
  const slug = document.body.dataset.page;
  const target = document.querySelector('.note-article #senior');
  if (!target) return;
  const fmt = (n, places = 1) => String(Number(n.toFixed(places)));
  const pct = n => n + '%';
  const year = n => n ? '第 ' + n + ' 年段' : '撞击前';
  const range = (name, min, max, start, format, presets = [], step = 1) =>
    ({name, min, max, start, format, presets, step});

  // Bars share one explicit scale within each group. The adjacent numbers are
  // always present, including zero and values too small for a full pixel.
  function display(heading, max, unit, rows) {
    const group = document.createElement('div');
    group.className = 'measure-group';
    const label = document.createElement('div');
    label.className = 'measure-title';
    label.textContent = heading;
    const limit = document.createElement('span');
    limit.textContent = '0 – ' + max + (unit ? ' ' + unit : '');
    label.append(limit);
    group.append(label);
    for (const [key, value, digits] of rows) {
      const row = document.createElement('div');
      row.className = 'measure-row';
      const description = document.createElement('span');
      description.textContent = key;
      const track = document.createElement('span');
      track.className = 'measure-track';
      track.setAttribute('aria-hidden', 'true');
      const bar = document.createElement('span');
      bar.style.width = (value / max * 100) + '%';
      track.append(bar);
      const reading = document.createElement('span');
      reading.textContent = digits == null ? String(value) :
        (value > 0 && value < 10**(-digits) ? '<' + (10**(-digits)).toFixed(digits) : value.toFixed(digits));
      row.append(description, track, reading);
      group.append(row);
    }
    return group;
  }

  function exercise(title, controls, evaluate, note) {
    const field = document.createElement('details');
    field.className = 'evidence-panel';
    const caption = document.createElement('summary');
    caption.textContent = title;
    const content = document.createElement('div');
    content.className = 'measure-body';
    const graph = document.createElement('div');
    const answer = document.createElement('div');
    answer.className = 'measure-result';
    answer.setAttribute('role', 'status');
    answer.setAttribute('aria-atomic', 'true');
    const explanation = document.createElement('small');
    explanation.textContent = note;
    field.append(caption, content);
    const fields = controls.map(({name,min,max,start,step,format,presets}, i) => {
      const control = document.createElement('div');
      control.className = 'measure-control';
      const label = document.createElement('label');
      const text = document.createElement('span');
      const slider = document.createElement('input');
      Object.assign(slider, {type:'range', min, max, step, value:start, id:'measure-'+i});
      label.htmlFor = slider.id;
      label.textContent = name;
      control.append(label, text, slider);
      slider.addEventListener('input', redraw);
      const buttons = presets.map(value => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = format(value);
        button.addEventListener('click', () => { slider.value = value; redraw(); });
        return {button, value};
      });
      if (buttons.length) {
        const box = document.createElement('div');
        box.className = 'measure-presets';
        box.append(...buttons.map(({button}) => button));
        control.append(box);
      }
      content.append(control);
      return () => {
        const value = slider.valueAsNumber;
        text.textContent = format(value);
        slider.setAttribute('aria-valuetext', text.textContent);
        buttons.forEach(b => b.button.setAttribute('aria-pressed', String(b.value === value)));
        return value;
      };
    });
    function redraw() {
      const [result, ...groups] = evaluate(...fields.map(read => read()));
      graph.replaceChildren(...groups);
      answer.textContent = result;
    }
    content.append(graph, answer, explanation);
    redraw();
    target.append(field);
  }

  if (slug === 'geo-map-scale') {
    exercise('图放大后，哪把尺子还能用？',
      [range('相对纸面原图的缩放比例',50,250,200,pct,[50,100,150,200,250],10)], scale => {
        const cm = scale/50;
        return ['原图中 2 厘米的线段现在长 ' + fmt(cm) + ' 厘米。仍按原数字比例尺读会得到 ' +
          (cm*1000).toFixed(0)+' 千米。同步缩放的线段比例尺仍读作 2000 千米。',
          display('由同一段图上距离估得的里程',5000,'千米',
            [['沿用原数值',Math.round(cm*1000)],['用线段尺',2000]])];
      }, '以七年级上册书末世界地形图为例，假设原图和线段比例尺一同等比例印刷，暂不计地图投影造成的局部变形。');
  }

  if (slug === 'geo-river-incision') {
    exercise('换一个测量起点，估计值相差多少？',
      [range('古河床上覆砾石层厚度',0,20,6,n=>n+' 米',[0,6,12,20])], gravel => {
        const naive = (24+gravel)/120;
        return ['从砾石顶面量起，高差为 ' + (24+gravel) + ' 米，估算为每年 ' + naive.toFixed(3) +
          ' 毫米。两期基岩面相差 24 米，年均下切 0.200 毫米。',
          display('平均下切速率',0.4,'毫米／年',[['砾石顶面',naive,3],['基岩面',0.2,3]])];
      }, '沿用图中的假设，古河床于 12 万年前弃置，砾石层以下的基岩面位置已知。下切速率的显示位数用于算例比较。');
  }

  if (slug === 'geo-endorheic-lake') {
    const rows=Array.from(target.querySelectorAll('details.reading-data tbody tr'), tr=>
      Array.from(tr.cells,cell=>cell.textContent.trim()));
    if(rows.length!==4 || rows.some(r=>r.length!==5 ||
        r.slice(1).some(v=>!Number.isFinite(Number(v.replace('−','-')))))) return;
    const lakes=rows.map(row=>row[0]);
    exercise('哪座湖的冰川区径流占比最大？',
      [range('按地理位置从西往东选湖泊',0,3,3,n=>lakes[n],[0,1,2,3])], idx => {
        // Use hundredths of a cubic kilometre so that e.g. 0.14+0.06-0.22 is exact.
        const [name,...values]=rows[idx];
        const [land,ice,loss]=values.map(v=>Math.round(100*Number(v.replace('−','-'))));
        const total=land+ice, net=total-loss;
        return [name+'的冰川区径流占入湖总径流的 '+fmt(100*ice/total)+'%。蓄水量年均'+
          (net<0?'减少':net>0?'增加':'变化')+' '+(Math.abs(net)/100).toFixed(2)+' 立方千米。',
          display('年均水量',1.5,'立方千米',[['入湖总径流',total/100,2],['湖面净蒸发',loss/100,2]])];
      }, '按上表体积数据计算。冰川区径流占比的分母是两类径流之和。计算蓄水量变化时再扣除湖面净蒸发量。');
  }

  if (slug === 'geo-impact-winter') {
    // Keep this explanation on exactly the precision and units of the cited table.
    const rows = Array.from(target.querySelectorAll('details.reading-data tbody tr'),
      tr => Array.from(tr.cells, cell => cell.textContent.trim()));
    if (rows.length !== 16 || rows.some((r,i) => r.length !== 5 ||
        r[0] !== (i ? String(i) : '前') ||
        r.slice(1).some((v,k) => !/^\d+\.\d{2}$/.test(v) || +v > (k<2 ? 100 : 20)))) return;
    const delta = (x,y,unit) => {
      const d = Math.round(x*100)-Math.round(y*100);
      return d === 0 ? '与原值相同' : (d > 0 ? '高' : '低') + ' ' + (Math.abs(d)/100).toFixed(2) + ' ' + unit;
    };
    exercise('逐年读图　光照恢复时，地表也在回暖吗？',
      [range('模拟时段',0,15,2,year,[0,1,2,5,15])], i => {
        const [,radiation,dust,temp,dustTemp] = rows[i].map(Number);
        const change = i === 0 ? '两种情景分别以各自撞击前的数值为基准。' :
          '尘、硫与烟炱共同作用时，和前一年段相比，光合有效辐射' +
          delta(radiation,Number(rows[i-1][1]),'瓦／平方米') + '，地表温度' +
          delta(temp,Number(rows[i-1][3]),'℃') + '。';
        return [year(i) + '。' + change,
          display('光合有效辐射',100,'瓦／平方米',[['尘、硫与烟炱',radiation,2],['仅硅酸盐尘',dust,2]]),
          display('地表温度',20,'℃',[['尘、硫与烟炱',temp,2],['仅硅酸盐尘',dustTemp,2]])];
      }, '同一项指标的两条横带共用量尺。数值取自上表的全球平均模拟结果，每个年段含 365 天。');
  }

  if (slug === 'geo-optical-depth') {
    exercise('计算直射光穿过大气后还剩多少', [
      range('太阳高度角', 10,90,30, n=>n+'°',[15,30,60,90]),
      range('垂直光学厚度', 0,3,0.5, n=>n.toFixed(2),[0,0.5,1,2],0.05)
    ], (angle, tau) => {
      const path = 1 / Math.sin(angle*Math.PI/180);
      const left = 100 * Math.exp(-path*tau);
      const percent = left < .01 ? '小于 0.01%' : '约为 ' + left.toFixed(2) + '%';
      return ['斜程相当于垂直路程的 ' + path.toFixed(2) + ' 倍，光学厚度为 ' +
        (path*tau).toFixed(2) + '。直射光透射率' + percent + '。',
        display('直射光透射率',100,'%',[['垂直入射',100*Math.exp(-tau),2],['所选角度',left,2]])];
    }, '采用水平匀质的平面大气模型，比较同一波长、垂直于光束的单位面积。只计算直射束，排除散射入射的光。');
  }

  if (slug === 'geo-travel-time') {
    exercise('北桥要等多久，去西岸才更快？',
      [range('北桥额外等候',0,12,0,n=>n+' 分钟',[0,3,7,10])], wait => {
        const viaNorth = 15 + wait;
        const east = Math.min(viaNorth,22);
        const route = viaNorth === 22 ? '经两桥用时相同' :
          viaNorth < 22 ? '经北桥较快' : '经南桥较快';
        const compare = east === 18 ? '两所诊所一样快。' :
          (east < 18 ? '去东岸' : '去西岸') + '快 ' + Math.abs(east-18) + ' 分钟。';
        return ['去东岸时，' + route + '。从村庄出发，' + compare,
          display('单程时间',30,'分钟',[['东岸经北桥',viaNorth],['东岸经南桥',22],['西岸',18]])];
      }, '只改变北桥的等候时间，通行时间仍为图中的假设值。不计候诊时间。');
  }

  if (slug === 'bio-age-standardization') {
    exercise('改变标准人口的年龄构成，比较两地死亡率',
      [range('标准人口中高龄组占比',0,100,20,pct,[0,10,20,30,100])], share => {
        const a = (10*(100-share)+100*share)/100;
        const b = (12*(100-share)+110*share)/100;
        return ['按相同的年龄构成计算，甲地为 ' + fmt(a,2) + '，乙地为 ' +
          fmt(b,2) + '。两地标化率相差 ' + fmt(b-a,2) + '／10 万。',
          display('年死亡率（每 10 万人）',110,'',[['甲地粗率',37,1],['乙地粗率',21.8,1],
            ['甲地标化率',a,2],['乙地标化率',b,2]])];
      }, '假想数据。计算粗率时，甲、乙两地高龄组分别占 30% 和 10%。上方滑块只改变标化率的权重，不改变两地的实际死亡人数。');
  }

  if (slug === 'bio-risk-comparison') {
    exercise('风险比同为 2，每千人中相差多少例？',
      [range('参照组一年发病风险',1,20,1,pct,[1,5,10,20])], base => {
        const difference = 10*base;
        return ['风险比为 2，风险差为 ' + base + ' 个百分点。两组每千人的预期病例数相差 ' +
          difference + ' 例。比值比约为 ' + (2*(100-base)/(100-2*base)).toFixed(2) + '。',
          display('一年内每千人新发病例数',400,'例',[['参照组',difference],['暴露组',2*difference]])];
      }, '只调整参照组的风险，暴露组风险始终为其两倍。此处为假设情景，不估计个人风险。');
  }

  if (slug === 'bio-attributable-fraction') {
    exercise('改变暴露人口比例，估算可避免的病例数',
      [range('一万人中有暴露者的比例',0,100,20,pct,[0,20,50,100])], share => {
        const total = 100 + share;
        return ['有暴露者 ' + (100*share) + ' 人。若去除该暴露，预计可少 ' + share +
          ' 例，约占原有病例的 ' + fmt(100*share/total,2) + '%。',
          display('一年预期病例数',200,'例',[['原情景',total],['去除暴露后',100]])];
      }, '假设两组的一年发病风险分别为 2% 和 1%，且去除暴露后人人的风险都变为 1%。下方研究的实际统计值不随滑块改变。');
  }

  if (slug === 'bio-antipredator-behaviour') {
    exercise('同样多的警戒时间，全群一起抬头会怎样？',
      [range('斑马群的大小',1,12,10,n=>n+' 匹',[1,5,10,12]),
       range('每匹在随机时刻保持警戒的概率',0,50,10,pct,[0,10,25,50])], (n,p) => {
        const coverage = 100*(1-(1-p/100)**n);
        return ['随机选一个时刻，至少有一匹在警戒的概率，独立时为 ' + coverage.toFixed(2) +
          '%，完全同步时为 ' + p + '%。',
          display('至少一匹在警戒的概率',100,'%',[['彼此独立',coverage,2],['完全同步',p,2]])];
      }, '这里比较两种假设。若全群总是同时抬头又同时低头，增加成员也无法填补无人警戒的时段。警戒并不保证发现捕食者。');
  }

  if (slug === 'bio-hatching-success') {
    exercise('只知道有 60 枚孵出，受精率能确定吗？',
      [range('100 枚卵中的受精卵数',60,100,80,n=>n+' 枚',[60,80,100])], fertilized => {
        const success = 6000/fertilized;
        return ['受精率为 ' + fertilized + '%。以受精卵为分母，孵化率约为 ' + fmt(success,2) +
          '%。以全部卵为分母，孵化率始终是 60%。',
          display('卵的去向',100,'枚',[['孵出',60],['受精后中止',fertilized-60],['未受精',100-fertilized]])];
      }, '假设每枚卵的去向都已查明，所有雏鸟都来自受精卵。只改变 40 枚未孵出卵的分类。');
  }

  if (slug === 'econ-s-health-spending') {
    exercise('自付额相同，哪一户超过了预算的四成？',
      [range('每人每月自付额',0,1200,600,n=>n+' 元',[0,480,600,800],10)], amount => {
        const households = amount>800 ? '甲、乙两户都超过' : amount>480 ? '只有乙户超过' : '两户均未超过';
        const persons = (amount>800 ? 2 : 0) + (amount>480 ? 4 : 0);
        return ['甲户占 ' + fmt(amount/20,2) + '%，乙户占 ' + fmt(amount/12,2) +
          '%。' + households + '预算的四成，计入 ' + persons + ' 人，共 6 人。',
          display('自付额占可用预算的比例',100,'%',[['甲户',amount/20,2],['乙户',amount/12,2]])];
      }, '沿用本节算例。甲户 2 人，预算每人 2000 元，乙户 4 人，预算每人 1200 元。恰好等于四成时不计入。');
  }

  if (slug === 'econ-f-precautionary-saving') {
    exercise('保持期望值不变，改变两种结果的差距',
      [range('每种结果偏离均值的金额',0,2000,1000,n=>n+' 元',[0,500,1000,2000],100)], deviation => {
        const low = 2000-deviation, high = 2000+deviation;
        return ['两种结果的平均值为 ' + (low+high)/2 + ' 元，标准差为 ' + deviation +
          ' 元。' + (deviation ? '两种结果相差 ' + 2*deviation + ' 元。' : '两种结果相同，没有金额波动。'),
          display('下期可用金额',4000,'元',[['情形一',low],['情形二',high]])];
      }, '两种结果各占一半。这里只计算未来金额的分布。要推断今天的储蓄额，还需要了解当前收入、偏好和借贷条件。');
  }
})();
