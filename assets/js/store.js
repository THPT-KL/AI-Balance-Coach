window.AIB = window.AIB || {};
AIB.store = (function(){
  const KEY='aib.v3', DAY=864e5;
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY)); } catch(e){ st = null; }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(st)); return true; }catch(e){ return false; } }
  function rnd(n){ const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789',b=new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x=>a[x%a.length]).join(''); }
  return {
    profile:()=>st&&st.profile,
    records:()=>(st&&st.records)||[],
    join(cls){ st={profile:{pid:rnd(6),cls:cls,start:new Date().toISOString(),consent:{v:AIB_CONFIG.CONSENT_VERSION,at:new Date().toISOString()}},records:[]}; return save(); },
    // data: chỉ mã có cấu trúc (gửi được ở GĐ2). local: ghi chú tự do, chỉ ở máy học sinh.
    add(type,data,local){ if(!st) return false; st.records.unshift({id:rnd(8),type:type,at:new Date().toISOString(),week:this.week(),data:data||{},local:local||''}); return save(); },
    week(){ if(!st) return 1; return Math.min(4, Math.max(1, Math.floor((Date.now()-new Date(st.profile.start))/(7*DAY))+1)); },
    count(type,week){ return this.records().filter(r=>r.type===type&&(!week||r.week===week)).length; },
    exportCsv(){
      const q=v=>'"'+String(v).replace(/"/g,'""')+'"', p=st.profile;
      const rows=['pid,class,time,week,type,detail'];
      this.records().forEach(r=>rows.push([p.pid,p.cls,r.at,r.week,r.type,JSON.stringify(r.data)].map(q).join(',')));
      return '\uFEFF'+rows.join('\n'); // không xuất ghi chú cục bộ
    },
    clear(){ st=null; try{localStorage.removeItem(KEY);}catch(e){} }
  };
})();
