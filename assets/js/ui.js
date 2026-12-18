window.AIB = window.AIB || {};
AIB.ui = (function(){
  // h(): tạo phần tử bằng textContent, không dùng innerHTML nên nội dung người dùng không thể chèn mã.
  function h(tag, attrs, kids){
    const e = document.createElement(tag);
    for (const k in (attrs||{})){
      const v = attrs[k];
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k,'');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    [].concat(kids==null?[]:kids).forEach(c => { if (c!=null && c!==false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  let tt;
  function toast(msg){
    let t = document.getElementById('toast');
    if (!t){ t = h('div',{id:'toast',class:'toast',role:'status','aria-live':'polite'}); document.body.append(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(()=>{t.hidden=true},3000);
  }
  function ask(title, text, okLabel){
    return new Promise(res => {
      const d = h('dialog',{},[h('h3',{},title),h('p',{},text),
        h('div',{class:'row'},[h('button',{class:'btn alt',onclick:()=>{d.close();res(false)}},'Huỷ'),
        h('button',{class:'btn danger',onclick:()=>{d.close();res(true)}},okLabel||'Đồng ý')])]);
      d.addEventListener('close',()=>{d.remove();res(false)}); document.body.append(d); d.showModal();
    });
  }
  return {h,toast,ask};
})();
