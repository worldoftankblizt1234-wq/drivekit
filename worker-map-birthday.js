/* DriveKit Worker — FINAL SECURE: token chi o Worker, frontend goi Worker tiles, Worker gui header trinh duyet de qua chan Facebook, khong lo token o frontend */
/* DriveKit Worker — SECURE: token chi o Worker, frontend goi /api/signs (Graph API), khong dung VTP tiles bi Facebook chan, khong lo token o frontend */
/* DriveKit Worker — FIXED Mapillary tiles (z>14 = 204 d? MapLibre overzoom, không tr? tile cha d?i l?t tile con) */
const SEARCH_TTL =7*24*3600, ROUTE_TTL =24*3600, ROUTE_TTL_TRAFFIC =2*3600;
const GEOCODE_TTL =30*24*3600, WARNING_TTL =30*24*3600, MAPILLARY_TTL =24*3600;
const DEFAULT_VALHALLA_URL ='https://animated-trout-7797pr9v5779fgxx-8002.app.github.dev';
const MAPILLARY_ICON_BASE ='https://drive-kit.pages.dev/map/mapillary_sign';
// [v134] Google Calendar: Client ID la cong khai (de ca Worker + frontend).
// Client Secret CHI o Worker secret GOOGLE_CALENDAR_CLIENT_SECRET,
// KHONG bao gio de trong code.
const GCAL_CLIENT_ID = '989440698208-g9941a67tjdm9qbr5rkhr89837742cqi.apps.googleusercontent.com';
const GCAL_REDIRECT_URI = 'https://drive-kit.pages.dev/map/';
/* [v377] Firebase ID token phai verify bang JWKS securetoken; oauth2 tokeninfo chi nhan Google OAuth ID token nen luon tra 401 cho token Firebase. */
let gcalJwksCache = null;
async function verifyFirebaseIdToken(idToken){
  try{
    if(!idToken || typeof idToken !== 'string') return null;
    const parts = idToken.split('.');
    if(parts.length !== 3) return null;
    const b64 = (x) => { x = x.replace(/-/g, '+').replace(/_/g, '/'); while(x.length % 4) x += '='; return atob(x); };
    const header = JSON.parse(b64(parts[0]));
    const payload = JSON.parse(b64(parts[1]));
    const now = Math.floor(Date.now() / 1000);
    if(!payload || payload.exp < now || payload.aud !== 'drivekit-c88ef' || payload.iss !== 'https://securetoken.google.com/drivekit-c88ef' || !payload.sub) return null;
    if(!gcalJwksCache || gcalJwksCache.at < Date.now() - 3600000){
      const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
      if(!r.ok) return null;
      gcalJwksCache = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const jwk = gcalJwksCache.keys.find(k => k.kid === header.kid);
    if(!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name:'RSASSA-PKCS1-v1_5', hash:'SHA-256' }, false, ['verify']);
    const sig = Uint8Array.from(b64(parts[2]), c => c.charCodeAt(0));
    const okSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, new TextEncoder().encode(parts[0] + '.' + parts[1]));
    return okSig ? String(payload.sub) : null;
  }catch(e){ return null; }
}
/* [v377] Google co luc khong tra refresh token du da prompt=consent; access token ngan han van tao duoc lich ngay thay vi bat cap quyen lap vo han. */
async function gcalAccessToken(env, uid){
  if(!env.DRIVEKIT_KV) return { error:'kv not configured', status:500 };
  const refresh = await env.DRIVEKIT_KV.get('gcal_refresh_' + uid);
  let refreshDead = false;
  if(refresh){
    if(!env.GOOGLE_CALENDAR_CLIENT_SECRET) return { error:'calendar not configured', status:500 };
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method:'POST', headers:{ 'Content-Type':'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type:'refresh_token', refresh_token:refresh, client_id:GCAL_CLIENT_ID, client_secret:env.GOOGLE_CALENDAR_CLIENT_SECRET })
    });
    const tj = await tr.json().catch(() => ({}));
    if(tr.ok && tj.access_token) return { access: tj.access_token };
    if(tj && tj.error === 'invalid_grant'){ await env.DRIVEKIT_KV.delete('gcal_refresh_' + uid); refreshDead = true; }
    else return { error:(tj && (tj.error_description || tj.error)) || 'token refresh failed', status:502 };
  }
  const stored = await env.DRIVEKIT_KV.get('gcal_access_' + uid);
  if(stored) return { access: stored, accessOnly:true };
  return { error: refreshDead ? 'calendar_reauth_required' : 'not_connected', status:401 };
}
const CORS ={
  'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type, Authorization, X-DriveKit-Client'
};
function json(d, s=200){
  return new Response(JSON.stringify(d), {
    status:s, headers:{
      ...CORS, 'Content-Type':'application/json'
    }
  });
}
function sanitizeKey(s){
  return String(s||'').toLowerCase().trim().replace(/\s+/g, '_').replace(/[^a-z0-9_\-]/g, '');
}
function makeRouteKey(a, b, m, specs=null){
  const r=n=>Math.round(n*10000)/10000;
  let k=`${r(a.lat)}_${r(a.lng)}__${r(b.lat)}_${r(b.lng)}__${m}`;
  if(specs){
    if(specs.seats) k+=`_s${specs.seats}`;
    if(specs.axles) k+=`_a${specs.axles}`;
    if(specs.bus_type) k+=`_b${sanitizeKey(specs.bus_type)}`;
    // [v147] Can nang / kich thuoc / container xe tai (anh huong tuyen TomTom).
    if(specs.weight) k+=`_w${specs.weight}`;
    if(specs.length) k+=`_l${specs.length}`;
    if(specs.width) k+=`_wd${specs.width}`;
    if(specs.height) k+=`_h${specs.height}`;
    if(specs.container) k+=`_c${sanitizeKey(specs.container)}`;
  }
  return k;
}
function haversine(lat1, lng1, lat2, lng2){
  const R=6371000, p1=lat1*Math.PI/180, p2=lat2*Math.PI/180, dp=(lat2-lat1)*Math.PI/180, dl=(lng2-lng1)*Math.PI/180;
  const a=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
  return R*2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function translateInstruction(t){
  if(!t) return '';
  let vi=t;
  // DIEM DEN PHAI DICH TRUOC 'on' -> 'tren', neu khong se ra 'Your destinati tren is tren the right'
  vi=vi.replace(/Your destination is on the right side/gi, 'Điểm đến của bạn ở bên phải');
  vi=vi.replace(/Your destination is on the left side/gi, 'Điểm đến của bạn ở bên trái');
  vi=vi.replace(/Your destination is on the right/gi, 'Điểm đến của bạn ở bên phải');
  vi=vi.replace(/Your destination is on the left/gi, 'Điểm đến của bạn ở bên trái');
  vi=vi.replace(/Your destination is ahead/gi, 'Điểm đến của bạn ở phía trước');
  vi=vi.replace(/Destination is on the right/gi, 'Điểm đến ở bên phải');
  vi=vi.replace(/Destination is on the left/gi, 'Điểm đến ở bên trái');
  vi=vi.replace(/You have arrived at your destination/gi, 'Bạn đã đến nơi');
  vi=vi.replace(/You have arrived/gi, 'Bạn đã đến nơi');
  vi=vi.replace(/Arrive at your destination/gi, 'Đến nơi');
  vi=vi.replace(/Drive (north|south|east|west)/gi, (m, d)=>{
    const dd={ north:'Bắc', south:'Nam', east:'Ðông', west:'Tây' };
    return `Đi về hướng ${dd[d.toLowerCase()]}`;
  });
  vi=vi.replace(/Head northeast/gi, 'Đi về hướng đông bắc');
  vi=vi.replace(/Head northwest/gi, 'Đi về hướng tây bắc');
  vi=vi.replace(/Head southeast/gi, 'Đi về hướng đông nam');
  vi=vi.replace(/Head southwest/gi, 'Đi về hướng tây nam');
  vi=vi.replace(/Head (north|south|east|west)/gi, (m, d)=>{
    const dd={ north:'Bắc', south:'Nam', east:'Ðông', west:'Tây' };
    return `Đi về hướng ${dd[d.toLowerCase()]}`;
  });
  vi=vi.replace(/Make a U-turn/gi, 'Quay đầu');
  vi=vi.replace(/Turn sharp left/gi, 'Rẽ ngoặt sang trái');
  vi=vi.replace(/Turn sharp right/gi, 'Rẽ ngoặt sang phải');
  vi=vi.replace(/Turn slight left/gi, 'Chếch sang trái');
  vi=vi.replace(/Turn slight right/gi, 'Chếch sang phải');
  vi=vi.replace(/Bear left/gi, 'Chếch sang trái');
  vi=vi.replace(/Bear right/gi, 'Chếch sang phải');
  vi=vi.replace(/Turn left/gi, 'Rẽ trái');
  vi=vi.replace(/Turn right/gi, 'Rẽ phải');
  vi=vi.replace(/Keep left/gi, 'Bám bên trái');
  vi=vi.replace(/Keep right/gi, 'Bám bên phải');
  vi=vi.replace(/Continue/gi, 'Tiếp tục');
  vi=vi.replace(/Merge/gi, 'Nhập làn');
  vi=vi.replace(/At the roundabout, take the (\d+)/gi, 'Tại vòng xuyến, đi lối ra thứ $1');
  vi=vi.replace(/Take the roundabout/gi, 'Vào vòng xuyến');
  vi=vi.replace(/Exit the roundabout/gi, 'Ra khỏi vòng xuyến');
  vi=vi.replace(/ onto /gi, ' vào ');
  // 'on' chi thay khi la tu rieng (\b), khong an vao 'destination'
  vi=vi.replace(/\bon\b(?=\s+(?!the\s+(right|left)))/gi, 'trên');
  vi=vi.replace(/Start/gi, 'Bắt đầu');
  vi=vi.replace(/Depart/gi, 'Khởi hành');
  return vi;
}
function decodePolyline6(str){
  if(!str) return [];
  const coords=[];
  let index=0, lat=0, lng=0;
  while(index<str.length){
    let b, shift=0, result=0;
    do{
      b=str.charCodeAt(index++)-63;
      result|=(b&0x1f)<<shift;
      shift+=5;
    }
    while(b>=0x20);
    const dlat=(result&1)?~(result>>1):(result>>1);
    lat+=dlat;
    shift=0;
    result=0;
    do{
      b=str.charCodeAt(index++)-63;
      result|=(b&0x1f)<<shift;
      shift+=5;
    }
    while(b>=0x20);
    const dlng=(result&1)?~(result>>1):(result>>1);
    lng+=dlng;
    coords.push([lat/1e6, lng/1e6]);
  }
  return coords;
}
function mapValhallaManeuver(type){
  const map={
    1:{
      type:'depart', modifier:''
    }, 2:{
      type:'turn', modifier:'right'
    }, 3:{
      type:'turn', modifier:'left'
    }, 4:{
      type:'arrive', modifier:''
    }, 5:{
      type:'turn', modifier:'right'
    }, 6:{
      type:'turn', modifier:'left'
    }, 7:{
      type:'continue', modifier:''
    }, 8:{
      type:'continue', modifier:''
    }, 9:{
      type:'turn', modifier:'slight right'
    }, 10:{
      type:'turn', modifier:'right'
    }, 11:{
      type:'turn', modifier:'sharp right'
    }, 12:{
      type:'turn', modifier:'uturn right'
    }, 13:{
      type:'turn', modifier:'uturn left'
    }, 14:{
      type:'turn', modifier:'sharp left'
    }, 15:{
      type:'turn', modifier:'left'
    }, 16:{
      type:'turn', modifier:'slight left'
    }, 17:{
      type:'continue', modifier:'straight'
    }, 18:{
      type:'turn', modifier:'slight right'
    }, 19:{
      type:'turn', modifier:'slight left'
    }, 20:{
      type:'turn', modifier:'slight right'
    }, 21:{
      type:'turn', modifier:'slight left'
    }, 22:{
      type:'continue', modifier:'straight'
    }, 23:{
      type:'turn', modifier:'slight right'
    }, 24:{
      type:'turn', modifier:'slight left'
    }, 25:{
      type:'merge', modifier:''
    }, 26:{
      type:'roundabout', modifier:''
    }, 27:{
      type:'roundabout', modifier:''
    }, 28:{
      type:'continue', modifier:''
    }, 29:{
      type:'continue', modifier:''
    }, 30:{
      type:'continue', modifier:''
    }
  };
  return map[type]||{
    type:'continue', modifier:''
  };
}
function buildCostingAndOptions(mode, specs={
}){
  const modeMap={
    'driving':'auto', 'driving-traffic':'auto', 'hd':'motor_scooter', 'motorcycle':'motor_scooter', 'truck':'truck', 'bus':'bus', 'walking':'pedestrian', 'bicycle':'bicycle'
  };
  let costing=modeMap[mode]||'auto';
  const costingOptions={
  };
  if(mode==='truck'){
    costing='truck';
    // [v147] Dung can nang / kich thuoc that neu co (Valhalla: weight = tan, height/width/length = m).
    const _num = v => { const n = parseFloat(v); return (isFinite(n) && n > 0) ? n : null; };
    const _w = _num(specs.weight), _h = _num(specs.height), _wd = _num(specs.width), _l = _num(specs.length);
    costingOptions.truck={
      axle_count:parseInt(specs.axles)||2,
      ...( _w ? { weight:_w } : {} ),
      ...( _h ? { height:_h } : {} ),
      ...( _wd ? { width:_wd } : {} ),
      ...( _l ? { length:_l } : {} )
    };
  }
  if(mode==='bus'){
    if(specs.bus_type==='sleeper'){
      costing='truck';
      costingOptions.truck={
        axle_count:parseInt(specs.axles)||2, height:4.0, width:2.5, length:12.0, weight:20.0, use_highways:1.0, use_tolls:1.0
      };
    } else costing='bus';
  }
  return {
    costing, costing_options:costingOptions
  };
}
async function fetchValhallaRoute(from, to, mode, env, alternatives=4, specs=null){
  const baseUrl=(env.VALHALLA_URL||DEFAULT_VALHALLA_URL).replace(/\/$/, '');
  const {
    costing, costing_options
  }
  =buildCostingAndOptions(mode, specs||{
  });
  const body={
    locations:[{
      lat:from.lat, lon:from.lng
    }, {
      lat:to.lat, lon:to.lng
    }], costing, alternates:alternatives, units:'kilometers', directions_options:{
      units:'kilometers', language:'vi-VN'
    }
  };
  if(costing_options&&Object.keys(costing_options).length>0) body.costing_options=costing_options;
  const controller=new AbortController();
  const timeoutId=setTimeout(()=>controller.abort(), 12000);
  try{
    const res=await fetch(`${baseUrl}/route`, {
      method:'POST', headers:{
        'Content-Type':'application/json'
      }, body:JSON.stringify(body), signal:controller.signal
    });
    clearTimeout(timeoutId);
    if(!res.ok){
      const errText=await res.text().catch(()=>'');
      throw new Error(`Valhalla HTTP ${res.status}: ${errText.slice(0,100)}`);
    }
    let data;
    try{
      data=await res.json();
    } catch(e){
      throw new Error('Valhalla không tr? v? JSON. Server có th? dang ng?.');
    }
    if(!data.trip) throw new Error('Valhalla: Không tìm th?y tuy?n du?ng');
    const trips=[data.trip];
    if(data.alternates&&Array.isArray(data.alternates)) data.alternates.forEach(alt=>{
      if(alt.trip) trips.push(alt.trip);
    });
    return trips.map(trip=>{
      const leg=trip.legs?.[0]||{
      };
      const coords=decodePolyline6(leg.shape||'');
      const steps=(leg.maneuvers||[]).map(man=>{
        const loc=coords[man.begin_shape_index||0]||[from.lat, from.lng];
        const mapped=mapValhallaManeuver(man.type);
        return {
          maneuver:{
            location:[loc[1], loc[0]], type:mapped.type, modifier:mapped.modifier, instruction:translateInstruction(man.instruction||'')
          }
        };
      });
      return {
        geometry:{
          coordinates:coords
        }, distance:Math.round((trip.summary?.length||0)*1000), duration:trip.summary?.time||0, legs:[{
          steps
        }], provider:'Valhalla', mode
      };
    });
  } catch(err){
    clearTimeout(timeoutId);
    if(err.name==='AbortError') throw new Error('Valhalla timeout sau 12s. Server có th? b? treo.');
    throw err;
  }
}
/* ========== TOMTOM FALLBACK cho /api/route (Valhalla loi -> TomTom) ========== */
/* Chi goi khi Valhalla loi/timeout/tra ve rong. Ket qua TomTom duoc chuyen
   ve DUNG dinh dang web dang dung (giong fetchValhallaRoute), ke ca buoc re
   de doc giong noi. Khong dong vao logic cache: ket qua fallback cung duoc
   cache nhu tuyen Valhalla. Luu y: tham so xe tai (seats/axles/bus_type)
   khong map sang duoc thong so kich thuoc/tai trong cua TomTom, nen tuyen
   fallback cho xe tai co the bo qua mot so gioi han cau duong theo tai trong. */
function tomtomTravelMode(mode){
  const m=String(mode||'driving').toLowerCase();
  if(m==='walking'||m==='pedestrian') return 'pedestrian';
  if(m==='bicycle'||m==='bike') return 'bicycle';
  if(m==='motorcycle'||m==='motor_scooter'||m==='hd') return 'motorcycle';
  if(m==='truck'||m==='bus') return m;
  return 'car';
}
function mapTomTomManeuver(code){
  const c=String(code||'').toUpperCase();
  if(c.includes('LEFT')) return {type:'turn', modifier:'left'};
  if(c.includes('RIGHT')) return {type:'turn', modifier:'right'};
  if(c.includes('UTURN')||c.includes('U_TURN')) return {type:'turn', modifier:'uturn'};
  if(c.includes('ROUNDABOUT')) return {type:'roundabout', modifier:''};
  if(c.includes('ARRIVE')||c.includes('DESTINATION')) return {type:'arrive', modifier:''};
  if(c.includes('DEPART')) return {type:'depart', modifier:''};
  if(c.includes('MERGE')) return {type:'merge', modifier:''};
  return {type:'continue', modifier:''};
}
// [v146] Trong luong xe tai toi da theo so truc (Thong tu 46/2015/BGTVT):
// 2 truc 16 tan, 3 truc 24 tan, 4 truc 30 tan, >=5 truc 34 tan.
// Dung de truyen vehicleWeight cho TomTom (xe tai).
function vnTruckWeightKg(axles){
  const a = parseInt(axles) || 2;
  if (a <= 2) return 16000;
  if (a === 3) return 24000;
  if (a === 4) return 30000;
  return 34000;
}
// [2026-12-12] Xoay vong 8 key TomTom (TOMTOM_KEY + KEY2..KEY8, user them
// 2026-12-12): key nao het quota/loi thi nhay key ke, giong Geoapify.
function tomtomKeys(env){
  return [env.TOMTOM_KEY, env.TOMTOM_KEY2, env.TOMTOM_KEY3, env.TOMTOM_KEY4, env.TOMTOM_KEY5, env.TOMTOM_KEY6, env.TOMTOM_KEY7, env.TOMTOM_KEY8].filter(Boolean);
}
async function fetchTomTomRoute(from, to, mode, env, specs=null){
  const keys=tomtomKeys(env);
  if(!keys.length) throw new Error('Missing TOMTOM_KEY secret');
  let lastErr=null;
  for(const key of keys){
    try{ return await fetchTomTomRouteWithKey(from, to, mode, key, specs); }
    catch(e){ lastErr=e; }
  }
  throw lastErr||new Error('TomTom all keys failed');
}
async function fetchTomTomRouteWithKey(from, to, mode, key, specs=null){
  // TomTom dung thu tu lat,lon trong URL (nguoc voi GeoJSON).
  const loc=`${from.lat},${from.lng}:${to.lat},${to.lng}`;
  const u=new URL(`https://api.tomtom.com/routing/1/calculateRoute/${loc}/json`);
  u.searchParams.set('key', key);
  u.searchParams.set('travelMode', tomtomTravelMode(mode));
  // [v146] Xe tai: truyen tham so xe nhu TomTom ho tro (can nang, kich
  // thuoc, so truc). Truoc day chi co Valhalla nhan specs (ma Valhalla
  // dang chet) nen TomTom tinh tuyen xe tai nhu xe tai mac dinh.
  if (tomtomTravelMode(mode) === 'truck') {
    const axles = (specs && parseInt(specs.axles)) || 2;
    // [v147] Dung can nang / kich thuoc THAT neu frontend gui, khong thi suy tu so truc + mac dinh cu (v146).
    const _num = v => { const n = parseFloat(v); return (isFinite(n) && n > 0) ? n : null; };
    const weightKg = _num(specs && specs.weight) ? Math.round(_num(specs.weight) * 1000) : vnTruckWeightKg(axles);
    const len = _num(specs && specs.length) || 12;
    const wid = _num(specs && specs.width) || 2.5;
    const hei = _num(specs && specs.height) || 4;
    u.searchParams.set('vehicleCommercial', 'true');
    u.searchParams.set('vehicleWeight', String(weightKg));
    u.searchParams.set('vehicleAxleWeight', String(Math.round(weightKg / axles)));
    u.searchParams.set('vehicleLength', String(len));
    u.searchParams.set('vehicleWidth', String(wid));
    u.searchParams.set('vehicleHeight', String(hei));
  }
  // [v145] Xe may cam len cao toc o VN nhung TomTom motorcycle khong tu
  // tranh — test that xe may = o to 100% (ca tuyen CT.01). Bat buoc
  // avoid=motorways cho xe may de khong chi len cao toc.
  if (tomtomTravelMode(mode) === 'motorcycle') u.searchParams.set('avoid', 'motorways');
  u.searchParams.set('routeType', 'fastest');
  u.searchParams.set('traffic', 'true');
  // language=en-US co dinh: message tieng Anh roi dich qua translateInstruction()
  // (giong duong Valhalla), tranh truong hop TomTom khong ho tro vi-VN.
  u.searchParams.set('instructionsType', 'text');
  u.searchParams.set('language', 'en-US');
  u.searchParams.set('maxAlternatives', '4');
  const res=await fetch(u.toString(), {signal:AbortSignal.timeout(8000)});
  if(!res.ok) throw new Error(`TomTom HTTP ${res.status}`);
  const j=await res.json();
  if(!Array.isArray(j.routes)||j.routes.length===0) throw new Error('TomTom returned no routes');
  return j;
}
function tomtomToWebRoutes(ttJson, mode){
  const out=[];
  for(const r of (ttJson.routes||[])){
    const s=r.summary||{};
    const legs=Array.isArray(r.legs)?r.legs:[];
    const pts=[];
    for(const leg of legs){
      const lp=Array.isArray(leg.points)?leg.points:[];
      for(const p of lp){
        const last=pts[pts.length-1];
        if(!last||last.latitude!==p.latitude||last.longitude!==p.longitude) pts.push(p);
      }
    }
    // Thu tu [lat, lng] — giong decodePolyline6 cua Valhalla, web dao lai khi ve.
    const coords=pts.map(p=>[p.latitude, p.longitude]);
    if(coords.length<2) continue;
    const raw=(((r.guidance||{}).instructions)||[]).slice();
    raw.sort((a,b)=>(a.routeOffsetInMeters||0)-(b.routeOffsetInMeters||0));
    const steps=[];
    for(let i=0;i<raw.length;i++){
      const ins=raw[i];
      let pt=ins.point;
      if(!pt&&Number.isInteger(ins.pointIndex)&&pts[ins.pointIndex]) pt=pts[ins.pointIndex];
      if(!pt||typeof pt.latitude!=='number'||typeof pt.longitude!=='number') continue;
      const mapped=mapTomTomManeuver(ins.maneuver||ins.instructionType||'');
      const nextOff=i+1<raw.length?(raw[i+1].routeOffsetInMeters||0):(s.lengthInMeters||0);
      steps.push({
        maneuver:{
          location:[pt.longitude, pt.latitude],
          type:mapped.type, modifier:mapped.modifier,
          instruction:translateInstruction(ins.message||'')
        },
        distance:Math.max(0, nextOff-(ins.routeOffsetInMeters||0)),
        duration:ins.travelTimeInSeconds||0
      });
    }
    out.push({
      geometry:{coordinates:coords},
      distance:Math.round(s.lengthInMeters||0),
      duration:s.travelTimeInSeconds||0,
      legs:[{steps}],
      provider:'TomTom',
      mode
    });
  }
  return out.filter(r=>r.distance>0&&r.geometry.coordinates.length>=2);
}
/* ========== GEOAPIFY ROUTING (fallback 2) ========== */
/* Geoapify co che do motorcycle + scooter nen dung duoc cho moi loai xe
   (o to, xe may, xe tai, xe buyt, xe dap, di bo). Tra ve dung dinh dang
   web (giong Valhalla/TomTom). Key xoay vong GEOAPIFY_KEY1 -> KEY2 khi
   loi/429. Waypoints cua Geoapify la lat,lon (nguoc GeoJSON). */
function geoapifyRouteMode(mode){
  const m=String(mode||'driving').toLowerCase();
  if(m==='motorcycle') return 'motorcycle';
  if(m==='hd') return 'scooter';
  if(m==='truck') return 'truck';
  if(m==='bus') return 'bus';
  if(m==='walking'||m==='pedestrian') return 'walk';
  if(m==='bicycle'||m==='bike') return 'bicycle';
  return 'drive';
}
function mapGeoapifyManeuver(text){
  const t=String(text||'').toLowerCase();
  if(t.includes('rẽ trái')||t.includes('turn left')||t.includes(' left')) return {type:'turn', modifier:'left'};
  if(t.includes('rẽ phải')||t.includes('turn right')||t.includes(' right')) return {type:'turn', modifier:'right'};
  if(t.includes('quay đầu')||t.includes('u-turn')||t.includes('uturn')) return {type:'turn', modifier:'uturn'};
  if(t.includes('vòng xuyến')||t.includes('vòng xoay')||t.includes('roundabout')) return {type:'roundabout', modifier:''};
  if(t.includes('đến nơi')||t.includes('đích đến')||t.includes('arrive')||t.includes('destination')) return {type:'arrive', modifier:''};
  if(t.includes('xuất phát')||t.includes('bắt đầu')||t.includes('depart')||t.includes('start')) return {type:'depart', modifier:''};
  return {type:'continue', modifier:''};
}
async function fetchGeoapifyRoute(from, to, mode, env){
  // [v148] 3 key Geoapify (user dua 2026-12-03, ca 3 deu song) — xoay vong khi 1 key het quota/loi.
  const keys=[env.GEOAPIFY_KEY1, env.GEOAPIFY_KEY2, env.GEOAPIFY_KEY3].filter(Boolean);
  if(!keys.length) return null;
  const gMode=geoapifyRouteMode(mode);
  for(const key of keys){
    try{
      const u=`https://api.geoapify.com/v1/routing?waypoints=${from.lat},${from.lng}|${to.lat},${to.lng}&mode=${gMode}&apiKey=${encodeURIComponent(key)}`;
      const r=await fetch(u, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(8000) });
      if(!r.ok) continue;
      const j=await r.json();
      const feats=Array.isArray(j.features)?j.features:[];
      if(!feats.length) return null;
      const out=[];
      for(const f of feats){
        const props=f.properties||{};
        const geom=f.geometry||{};
        // Geoapify tra ve MultiLineString: coordinates = [ [[lon,lat],...], ... ] -> lam phang thanh 1 mang diem.
        let rawCoords=[];
        if(geom.type==='MultiLineString'&&Array.isArray(geom.coordinates)){
          for(const line of geom.coordinates){ if(Array.isArray(line)) rawCoords.push(...line); }
        }else if(Array.isArray(geom.coordinates)){
          rawCoords=geom.coordinates;
        }
        if(rawCoords.length<2) continue;
        const coords=rawCoords.map(c=>[c[1], c[0]]); // GeoJSON [lon,lat] -> web [lat,lon]
        const steps=[];
        const legs=Array.isArray(props.legs)?props.legs:[];
        for(const leg of legs){
          for(const st of (Array.isArray(leg.steps)?leg.steps:[])){
            const idx=Number.isInteger(st.from_index)?st.from_index:0;
            const c=rawCoords[idx]||rawCoords[0];
            const text=(st.instruction&&st.instruction.text)||'';
            const mapped=mapGeoapifyManeuver(text);
            steps.push({
              maneuver:{ location:[c[0], c[1]], type:mapped.type, modifier:mapped.modifier, instruction:text },
              distance:st.distance||0, duration:st.duration||0
            });
          }
        }
        out.push({
          geometry:{coordinates:coords},
          distance:Math.round(props.distance||0),
          duration:Math.round(props.time||0),
          legs:[{steps}],
          provider:'Geoapify', mode
        });
      }
      const good=out.filter(x=>x.distance>0&&x.geometry.coordinates.length>=2);
      if(good.length) return good;
      return null;
    }catch(e){ continue; }
  }
  return null;
}
/* ========== LOCATIONIQ DIRECTIONS (fallback cuoi) ========== */
/* Chi ho tro driving + walking (khong co xe may/xe tai/xe buyt). Dung cho
   o to va di bo khi ca Valhalla, Geoapify, TomTom deu loi. Key xoay vong
   LOCATIONIQ_KEY1/2/3. Dinh dang OSRM -> web. Toa do LocationIQ la lon,lat. */
function locationiqRouteProfile(mode){
  const m=String(mode||'driving').toLowerCase();
  if(m==='walking'||m==='pedestrian') return 'walking';
  if(m==='driving'||m==='driving-traffic') return 'driving';
  return null; // xe may, xe tai, xe buyt, xe dap: LocationIQ khong ho tro
}
function mapLocationIQManeuver(type, modifier){
  const t=String(type||'').toLowerCase();
  const mod=String(modifier||'').toLowerCase();
  if(t.includes('turn')) return {type:'turn', modifier:mod.includes('left')?'left':mod.includes('right')?'right':mod.includes('uturn')?'uturn':''};
  if(t.includes('roundabout')||t.includes('rotary')) return {type:'roundabout', modifier:''};
  if(t.includes('arrive')) return {type:'arrive', modifier:''};
  if(t.includes('depart')) return {type:'depart', modifier:''};
  if(t.includes('merge')) return {type:'merge', modifier:''};
  return {type:'continue', modifier:''};
}
async function fetchLocationIQRoute(from, to, profile, env, mode){
  const keys=[env.LOCATIONIQ_KEY1, env.LOCATIONIQ_KEY2, env.LOCATIONIQ_KEY3].filter(Boolean);
  if(!keys.length) return null;
  for(const key of keys){
    try{
      const u=`https://us1.locationiq.com/v1/directions/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?key=${encodeURIComponent(key)}&steps=true&geometries=geojson&overview=full&alternatives=true`;
      const r=await fetch(u, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(8000) });
      if(r.status===404) return null; // khong co tuyen
      if(!r.ok) continue;
      const j=await r.json();
      const routes=Array.isArray(j.routes)?j.routes:[];
      if(!routes.length) return null;
      const out=[];
      for(const rt of routes){
        const geom=rt.geometry||{};
        const rawCoords=Array.isArray(geom.coordinates)?geom.coordinates:[];
        if(rawCoords.length<2) continue;
        const coords=rawCoords.map(c=>[c[1], c[0]]); // [lon,lat] -> [lat,lon]
        const steps=[];
        const legs=Array.isArray(rt.legs)?rt.legs:[];
        for(const leg of legs){
          for(const st of (Array.isArray(leg.steps)?leg.steps:[])){
            const man=st.maneuver||{};
            const loc=Array.isArray(man.location)?man.location:null;
            const mapped=mapLocationIQManeuver(man.type, man.modifier);
            steps.push({
              maneuver:{ location:loc?[loc[0], loc[1]]:[from.lng, from.lat], type:mapped.type, modifier:mapped.modifier, instruction:man.instruction||'' },
              distance:st.distance||0, duration:st.duration||0
            });
          }
        }
        out.push({
          geometry:{coordinates:coords},
          distance:Math.round(rt.distance||0),
          duration:Math.round(rt.duration||0),
          legs:[{steps}],
          provider:'LocationIQ', mode
        });
      }
      const good=out.filter(x=>x.distance>0&&x.geometry.coordinates.length>=2);
      if(good.length) return good;
      return null;
    }catch(e){ continue; }
  }
  return null;
}
function fetchTimeout(url, ms){ const c=new AbortController(); const t=setTimeout(()=>c.abort(), ms||3500); return fetch(url,{signal:c.signal}).finally(()=>clearTimeout(t)); }
async function fetchTomTomSearch(q, keys, lat, lng, radius){
  const list=Array.isArray(keys)?keys:[keys].filter(Boolean);
  let lastErr=null;
  for(const key of list){
    try{
      let url=`https://api.tomtom.com/search/2/search/${encodeURIComponent(q)}.json?key=${key}&countrySet=VN&language=vi-VN&limit=50&idxSet=POI&typeahead=true`;
      if(lat&&lng) url+=`&lat=${lat}&lon=${lng}&radius=${radius||15000}`;
      const res=await fetchTimeout(url, 3500);
      if(!res.ok) throw new Error(`TomTom ${res.status}`);
      const data=await res.json();
      return (data.results||[]).map(r=>({
        name:(r.poi?.name||r.address?.freeformAddress||''), lat:r.position.lat, lng:r.position.lon, type:(r.type||'').toLowerCase()
      }));
    }catch(e){ lastErr=e; }
  }
  throw lastErr||new Error('TomTom search all keys failed');
}
async function fetchDuckDBSearch(q, lat, lng, radius, env){
  const baseUrl=env?.DUCKDB_SEARCH_URL;
  if(!baseUrl) return [];
  try{
    let url=`${baseUrl.replace(/\/$/,'')}?q=${encodeURIComponent(q)}`;
    if(lat&&lng){
      url+=`&lat=${lat}&lng=${lng}`;
      if(radius) url+=`&radius=${radius}`;
    }
    const controller=new AbortController();
    const timeoutId=setTimeout(()=>controller.abort(), 3000);
    const res=await fetch(url, {
      signal:controller.signal
    });
    clearTimeout(timeoutId);
    if(!res.ok) return [];
    const data=await res.json();
    const results=Array.isArray(data)?data:(data.results||data.data||[]);
    return results.map(r=>({
      name:r.name||r.title||'', lat:r.lat??r.latitude, lng:r.lng??r.lon??r.longitude, type:r.type||'poi', category:r.category||r.tag
    })).filter(r=>r.name&&typeof r.lat==='number'&&typeof r.lng==='number');
  } catch(e){
    return [];
  }
}
async function fetchPhotonSearch(q, lat, lng, radius){
  let url=`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=30&lang=vi`;
  if(lat&&lng){
    url+=`&lat=${lat}&lon=${lng}&location_bias_scale=0.3`;
    if(radius) url+=`&radius=${radius/1000}`;
  }
  const res=await fetchTimeout(url, 3500);
  if(!res.ok) throw new Error(`Photon ${res.status}`);
  const data=await res.json();
  return (data.features||[]).filter(f=>{
    const cc=f.properties?.countrycode;
    return !cc||cc==='VN'||cc==='vn';
  }).map(f=>{
    const props=f.properties||{
    };
    const [flng, flat]=f.geometry?.coordinates||[0, 0];
    let type='place';
    if(props.osm_key==='amenity'||props.osm_key==='shop'||props.osm_key==='tourism') type='poi';
    else if(props.osm_key==='highway') type='street';
    else if(props.osm_key==='place') type='place';
    else if(props.osm_key==='building'||props.type==='house') type='address';
    return {
      name:props.name||props.street||props.city||'', lat:flat, lng:flng, type, category:props.osm_value
    };
  }).filter(r=>r.name&&r.lat&&r.lng);
}
async function fetchMapTilerSearch(q, key, lat, lng){
  let url=`https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${key}&language=vi&limit=50&autocomplete=true&boundary.country=vn&types=poi,address,place`;
  if(lat&&lng) url+=`&proximity=${lng},${lat}`;
  const res=await fetchTimeout(url, 3500);
  if(!res.ok) throw new Error(`MapTiler ${res.status}`);
  const data=await res.json();
  return (data.features||[]).map(f=>({
    name:(f.properties?.name||f.text||''), lat:f.center[1], lng:f.center[0], type:(f.place_type?.[0]||'')
  }));
}
function mergeSearchResults(tomtom, duckdb, photon, maptiler){
  const all=[];
  const seenNames=new Set();
  const sources=[{
    data:tomtom, name:'tomtom'
  }, {
    data:duckdb, name:'duckdb'
  }, {
    data:photon, name:'photon'
  }, {
    data:maptiler, name:'maptiler'
  }];
  for(const src of sources){
    for(const item of src.data){
      const nameKey=(item.name||'').toLowerCase().trim().slice(0, 40);
      if(!nameKey||seenNames.has(nameKey)) continue;
      const tooClose=all.some(ex=>ex.lat!=null&&ex.lng!=null&&haversine(ex.lat, ex.lng, item.lat, item.lng)<25);
      if(tooClose) continue;
      seenNames.add(nameKey);
      all.push({
        ...item, _source:src.name
      });
    }
  }
  const typeScore={
    poi:4, place:3, geography:3, address:2, 'point address':2, street:1
  };
  all.sort((a, b)=>(typeScore[b.type]||0)-(typeScore[a.type]||0));
  return all.slice(0, 40);
}
/* ========== MAPILLARY SIGNS — FIXED ========== */
function getMapillaryToken(env){
  // Ch?p nh?n m?i tên secret thu?ng d?t nh?m: MAPILLARY_TOKEN / MAPILLARY_API / mapillary_api / MAPILLARY_ACCESS_TOKEN
  return env?.mapillary_api ||env?.MAPILLARY_TOKEN ||env?.MAPILLARY_API ||env?.MAPILLARY_ACCESS_TOKEN ||'';
}
function emptyTile(reason){
  // 204 nhung kèm header d? soi trong Network tab — tru?c dây tr? 204 tr?n nên không bi?t l?i ? dâu
  return new Response(null, {
    status:204, headers:{
      ...CORS, 'X-Tile-Empty':reason
    }
  });
}
async function handleMapillaryTile(z, x, y, env){
  const token =getMapillaryToken(env);
  if (!token) return emptyTile('no-token');
  if (!Number.isFinite(z) ||!Number.isFinite(x) ||!Number.isFinite(y)) return emptyTile('bad-xyz');
  // Mapillary CH? có tile ? z=14. MapLibre v?i source maxzoom:14 s? t? overzoom tile z14 lên z15-18.
  // FIX QUAN TR?NG: không du?c l?y tile z14 tr? v? nhu th? nó là tile z15/16/17/18.
  // T?a d? trong vector tile là t?a d? tuong d?i c?a tile dó (0-4096) — tr? tile cha cho tile con
  // s? làm toàn b? bi?n c?a ô cha b? nén vào 1 ô con, sai v? trí + nhân b?n 16 l?n ? z16.
  // Tr? 204 ? dây là ÐÚNG — MapLibre s? dùng l?i tile z14 dã t?i.
  if (z >14) return emptyTile('overzoom-use-z14');
  if (z <14) return emptyTile('only-z14');
  const url =`https://tiles.mapillary.com/maps/vtp/mly_map_feature_traffic_sign/2/14/${x}/${y}?access_token=${encodeURIComponent(token)}`;
  try{
    const res =await fetch(url, {
      headers:{
        'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36', 'Accept':'application/vnd.mapbox-vector-tile, application/x-protobuf, */*', 'Referer':'https://drive-kit.pages.dev/', 'Origin':'https://drive-kit.pages.dev'
      }
    });
    if (!res.ok) return emptyTile('mapillary-' +res.status);
    const buf =await res.arrayBuffer();
    const bytes =new Uint8Array(buf);
    if (bytes.length ===0) return emptyTile('empty-tile');
    if (bytes[0] ===0x3C ||bytes[0] ===0x7B) return emptyTile('html-or-json-not-mvt');
    return new Response(buf, {
      headers:{
        ...CORS, 'Content-Type':'application/vnd.mapbox-vector-tile', 'Cache-Control':'public, max-age=86400'
      }
    });
  } catch(err){
    return emptyTile('fetch-error');
  }
}
/* ========== TOMTOM TRAFFIC FLOW TILES ========== */
// GET /api/traffic/{z}/{x}/{y}.png -> tile TomTom Traffic Flow (absolute).
// Key TomTom giu o Worker (env.TOMTOM_KEY), khong lo ra frontend.
// Tile traffic thay doi nhanh nen chi cache 120s; loi tra 204 + header X-Tile-Empty
// (giong Mapillary) de MapLibre bo qua chu khong vo anh.
async function handleTrafficTile(z, x, y, env){
  const keys = tomtomKeys(env);
  if(!keys.length) return emptyTile('no-tomtom-key');
  if(!Number.isFinite(z)||!Number.isFinite(x)||!Number.isFinite(y)) return emptyTile('bad-xyz');
  if(z < 0 || z > 22) return emptyTile('z-range');
  // [2026-12-12] Chia tile cho 5 key theo hash toa do de chia quota, key loi thi thu key ke.
  const start = Math.abs(x*31 + y*17 + z*7) % keys.length;
  for(let i=0;i<keys.length;i++){
    const key = keys[(start+i)%keys.length];
    const url = `https://api.tomtom.com/traffic/map/4/tile/flow/absolute/${z}/${x}/${y}.png?key=${encodeURIComponent(key)}&thickness=6`; // [2026-12-08] vet giao thong day hon de phu giua duong, bot cam giac lech mep duong o zoom cao
    try{
      const res = await fetch(url, { headers:{ 'User-Agent':'DriveKit/1.0' } });
      if(!res.ok) continue;
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if(bytes.length === 0) return emptyTile('empty-tile');
      if(bytes[0] === 0x3C || bytes[0] === 0x7B) return emptyTile('html-or-json-not-png');
      return new Response(buf, { headers:{ ...CORS, 'Content-Type':'image/png', 'Cache-Control':'public, max-age=120' } });
    }catch(err){ continue; }
  }
  return emptyTile('tomtom-all-keys-failed');
}
// GET /api/traffic-vec/{z}/{x}/{y}.pbf -> TomTom Traffic Flow VECTOR tile (absolute).
// Frontend tu ve vet giua duong bang MapLibre line layer (2026-12-08).
async function handleTrafficVectorTile(z, x, y, env){
  const keys = tomtomKeys(env);
  if(!keys.length) return new Response(null, { status: 204, headers: CORS });
  if(!Number.isFinite(z)||!Number.isFinite(x)||!Number.isFinite(y)) return new Response(null, { status: 204, headers: CORS });
  if(z < 0 || z > 22) return new Response(null, { status: 204, headers: CORS });
  const start = Math.abs(x*31 + y*17 + z*7) % keys.length;
  for(let i=0;i<keys.length;i++){
    const key = keys[(start+i)%keys.length];
    const url = `https://api.tomtom.com/traffic/map/4/tile/flow/absolute/${z}/${x}/${y}.pbf?key=${encodeURIComponent(key)}`;
    try{
      const res = await fetch(url, { headers:{ 'User-Agent':'DriveKit/1.0' } });
      if(!res.ok) continue;
      const buf = await res.arrayBuffer();
      if(buf.byteLength === 0) return new Response(null, { status: 204, headers: CORS });
      return new Response(buf, { headers:{ ...CORS, 'Content-Type':'application/x-protobuf', 'Cache-Control':'public, max-age=120' } });
    }catch(err){ continue; }
  }
  return new Response(null, { status: 204, headers: CORS });
}
async function handleMapillaryGraph(path, url, env){
  const token=getMapillaryToken(env);
  if(!token) return json({ error:'missing mapillary_api secret' }, 500);
  const rest=path.slice('/api/mapillary-graph/'.length);
  if(!/^(images|image_ids|[0-9]+\/tiles|[0-9]+)$/.test(rest)) return json({ error:'unknown graph path' }, 404);
  const sp=new URLSearchParams(url.search);
  sp.delete('access_token');
  const qs=sp.toString();
  const upstream='https://graph.mapillary.com/'+rest+(qs?'?'+qs:'');
  try{
    const res=await fetch(upstream, { headers:{ 'Accept':'application/json', 'Authorization':'OAuth '+token, 'User-Agent':'DriveKit/1.0' } });
    const buf=await res.arrayBuffer();
    return new Response(buf, { status:res.status, headers:{ ...CORS, 'Content-Type':'application/json' } });
  }catch(err){ return json({ error:'graph fetch failed' }, 502); }
}
async function handleMapillaryCoverage(z, x, y, env){
  const token=getMapillaryToken(env);
  if(!token) return emptyTile('no-token');
  if(!Number.isFinite(z)||!Number.isFinite(x)||!Number.isFinite(y)) return emptyTile('bad-xyz');
  if(z<6||z>14) return emptyTile('coverage-z-range');
  const url=`https://tiles.mapillary.com/maps/vtp/mly1_public/2/${z}/${x}/${y}?access_token=${encodeURIComponent(token)}`;
  try{
    const res=await fetch(url, { headers:{ 'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' } });
    if(!res.ok) return emptyTile('mapillary-'+res.status);
    const buf=await res.arrayBuffer();
    const bytes=new Uint8Array(buf);
    if(bytes.length===0) return emptyTile('empty-tile');
    if(bytes[0]===0x3C||bytes[0]===0x7B) return emptyTile('html-or-json-not-mvt');
    return new Response(buf, { headers:{ ...CORS, 'Content-Type':'application/vnd.mapbox-vector-tile', 'Cache-Control':'public, max-age=86400' } });
  }catch(err){ return emptyTile('fetch-error'); }
}
function splitBbox(minLng, minLat, maxLng, maxLat){
  const boxes=[];
  const STEP=0.09;
  for(let lat=minLat;
  lat<maxLat;
  lat+=STEP){
    for(let lng=minLng;
    lng<maxLng;
    lng+=STEP){
      boxes.push([lng, lat, Math.min(lng+STEP, maxLng), Math.min(lat+STEP, maxLat)]);
    }
  }
  return boxes.slice(0, 25);
}
async function handleMapillarySigns(p, env){
  const token=getMapillaryToken(env);
  if(!token) return json({
    error:'missing mapillary_api secret'
  }, 500);
  const minLng=parseFloat(p.get('minLng')), minLat=parseFloat(p.get('minLat'));
  const maxLng=parseFloat(p.get('maxLng')), maxLat=parseFloat(p.get('maxLat'));
  if([minLng, minLat, maxLng, maxLat].some(isNaN)) return json({
    error:'invalid bounds, can minLng,minLat,maxLng,maxLat'
  }, 400);
  const key=`mly:${minLng.toFixed(3)}_${minLat.toFixed(3)}_${maxLng.toFixed(3)}_${maxLat.toFixed(3)}`;
  if(env.DRIVEKIT_KV){
    const cached=await env.DRIVEKIT_KV.get(key);
    if(cached) return json({
      signs:JSON.parse(cached), source:'cache'
    });
  }
  const boxes=splitBbox(minLng, minLat, maxLng, maxLat);
  const all=new Map();
  await Promise.all(boxes.map(async([a, b, c, d])=>{
    const url=`https://graph.mapillary.com/map_features?access_token=${encodeURIComponent(token)}`+`&fields=id,geometry,object_value,object_type,first_seen_at,last_seen_at,aligned_direction,images{id,thumb_1024_url,captured_at}`+`&bbox=${a},${b},${c},${d}&limit=2000`;
    const res=await fetch(url, {
      headers:{
        'Accept':'application/json', 'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      }
    });
    if(!res.ok){
      console.log('mapillary graph fail', res.status);
      return;
    }
    const data=await res.json();
    (data.data||[]).forEach(f=>{
      if(!all.has(f.id)) all.set(f.id, {
        id:f.id, value:f.object_value, type:f.object_type, lng:f.geometry?.coordinates?.[0], lat:f.geometry?.coordinates?.[1], icon:`${MAPILLARY_ICON_BASE}/${f.object_value}.svg`, image:f.images?.data?.[0]?.thumb_1024_url||null, last_seen_at:f.last_seen_at
      });
    });
  }));
  const signs=[...all.values()];
  if(signs.length&&env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(key, JSON.stringify(signs), {
    expirationTtl:MAPILLARY_TTL
  }).catch(()=>{
  });
  return json({
    signs, source:'api', count:signs.length
  });
}
async function handleSearch(q, env, lat, lng, radius){
  if(!q||q.length<2) return json({
    results:[]
  });
  const key=`s:${sanitizeKey(q)}:${lat?lat.toFixed(2)+'_'+lng.toFixed(2):''}`;
  const isNearby=(lat&&lng);
  if(!isNearby&&env.DRIVEKIT_KV){
    const cached=await env.DRIVEKIT_KV.get(key);
    if(cached) return json({
      results:JSON.parse(cached).results, source:'cache'
    });
  }
  const [tomtom, duckdb, photon, maptiler]=await Promise.all([fetchTomTomSearch(q, tomtomKeys(env), lat, lng, radius).catch(()=>[]), fetchDuckDBSearch(q, lat, lng, radius, env).catch(()=>[]), fetchPhotonSearch(q, lat, lng, radius).catch(()=>[]), fetchMapTilerSearch(q, env.MAPTILER_KEY, lat, lng).catch(()=>[])]);
  const combined=mergeSearchResults(tomtom, duckdb, photon, maptiler);
  if(combined.length>0&&!isNearby&&env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(key, JSON.stringify({
    results:combined
  }), {
    expirationTtl:SEARCH_TTL
  }).catch(()=>{
  });
  return json({
    results:combined, source:'api', counts:{
      tomtom:tomtom.length, duckdb:duckdb.length, photon:photon.length, maptiler:maptiler.length, merged:combined.length
    }
  });
}
async function handleRoute(from, to, mode, env, nocache=false, specs=null){
  const rk=makeRouteKey(from, to, mode, specs);
  const key=`r:${rk}`;
  if(!nocache&&env.DRIVEKIT_KV){
    const cached=await env.DRIVEKIT_KV.get(key);
    if(cached) return json({
      routes:JSON.parse(cached).routes, source:'cache'
    });
  }
  let routes;
  let provider='Valhalla';
  let lastErr=null;
  try{
    const vRoutes=await fetchValhallaRoute(from, to, mode, env, 4, specs);
    if(!vRoutes||!vRoutes.some(r=>r&&r.geometry&&Array.isArray(r.geometry.coordinates)&&r.geometry.coordinates.length>=2&&r.distance>0)) throw new Error('Valhalla returned no usable routes');
    routes=vRoutes;
  }catch(e){ lastErr=e; }
  // Fallback 2: Geoapify (co xe may, dung cho moi loai xe). De truoc TomTom
  // de do ton 2.500 luot TomTom/ngay (TomTom con phai chia cho tim kiem).
  if(!routes){
    try{
      const gRoutes=await fetchGeoapifyRoute(from, to, mode, env);
      if(gRoutes&&gRoutes.length){ routes=gRoutes; provider='Geoapify'; }
    }catch(e){ lastErr=e; }
  }
  // Fallback 3: TomTom. Also ask TomTom when Geoapify returned only one
  // route, because TomTom can return real alternatives in one request.
  if(!routes || routes.length < 2){
    try{
      const tt=await fetchTomTomRoute(from, to, mode, env, specs);
      const tRoutes=tomtomToWebRoutes(tt, mode);
      if(tRoutes&&tRoutes.length && (!routes || tRoutes.length > routes.length)){ routes=tRoutes; provider='TomTom'; }
    }catch(e){ if(!routes) lastErr=e; }
  }
  // Fallback cuoi: LocationIQ (chi o to + di bo, khong co xe may).
  if(!routes){
    const liqProfile=locationiqRouteProfile(mode);
    if(liqProfile){
      try{
        const lRoutes=await fetchLocationIQRoute(from, to, liqProfile, env, mode);
        if(lRoutes&&lRoutes.length){ routes=lRoutes; provider='LocationIQ'; }
      }catch(e){ lastErr=e; }
    }
  }
  if(!routes||!routes.length) throw lastErr||new Error('No route provider returned a route');
  if(routes&&routes.length>0&&!nocache&&env.DRIVEKIT_KV){
    const ttl=mode==='driving-traffic'?ROUTE_TTL_TRAFFIC:ROUTE_TTL;
    env.DRIVEKIT_KV.put(key, JSON.stringify({
      routes, mode, specs
    }), {
      expirationTtl:ttl
    }).catch(()=>{
    });
  }
  return json({
    routes, source:'api', provider
  });
}
async function handleGeocode(lat, lng, env){
  const key=`g:${Math.round(lat*1000)}_${Math.round(lng*1000)}`;
  if(env.DRIVEKIT_KV){
    const cached=await env.DRIVEKIT_KV.get(key);
    if(cached) return json({
      name:cached, source:'cache'
    });
  }
  // Dia chi CHINH XAC cho AI (2026-12-01): MapTiler cu chi tra ten duong +
  // nuoc ("Duong Xuyen A AH1, Viet Nam") nen AI doan sai tinh (VD tuong
  // Bien Hoa la Quang Ngai). Thu tu: Photon (free, khong key, chi tiet
  // toi ten dia diem/duong/khu pho/phuong) -> Nominatim (free, khong key,
  // dia chi day du) -> MapTiler cu. Gioi han 1 req/s moi ben, KV cache
  // 30 ngay theo o 100m nen luong goi thuc te rat nho.
  let name='', source='';
  try{
    const pr=await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=vi`, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(5000) });
    if(pr.ok){
      const pj=await pr.json();
      const p=pj.features?.[0]?.properties;
      if(p){
        const parts=[p.name, p.street, p.locality, p.district, p.city].filter(Boolean);
        const seen=new Set(), uniq=[];
        for(const x of parts){ const k=String(x).toLowerCase(); if(!seen.has(k)){ seen.add(k); uniq.push(x); } }
        name=uniq.join(', ');
        if(name) source='photon';
      }
    }
  }catch(e){}
  if(!name){
    try{
      const nr=await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=18&addressdetails=1`, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(5000) });
      if(nr.ok){
        const nj=await nr.json();
        if(nj&&nj.display_name){ name=nj.display_name; source='nominatim'; }
      }
    }catch(e){}
  }
  if(!name){
    try{
      const url=`https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${env.MAPTILER_KEY}&language=vi&limit=1`;
      const res=await fetch(url);
      const data=await res.json();
      name=data.features?.[0]?.place_name_vi||data.features?.[0]?.place_name||'';
      if(name) source='maptiler';
    }catch(e){}
  }
  if(name&&env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(key, name, {
    expirationTtl:GEOCODE_TTL
  }).catch(()=>{
  });
  return json({
    name, source:source||'api'
  });
}

/* ========== NEARBY SEARCH (2026-12-01): Geoapify chinh, LocationIQ du phong.
   App gui: ?lat=&lon=&radius=<km>&category=<app value>&limit=
   Tra ve: mang [{name, lat, lon, distance_km, address}] — dung format
   fetchNearbyPlaces() o app dang doc (place.name/lat/lon/distance_km).
   Map 34 loai cua app sang category Geoapify (dang cham) va tag OSM
   cua LocationIQ. KV cache 24h theo o 100m + loai + ban kinh. */
const NEARBY_TTL = 24*3600;
const NEARBY_CAT = {
  restaurant:{ geo:'catering.restaurant', liq:'amenity:restaurant' },
  cafe:{ geo:'catering.cafe', liq:'amenity:cafe' },
  gas_station:{ geo:'service.vehicle.fuel', liq:'amenity:fuel' },
  atm:{ geo:'service.financial.atm', liq:'amenity:atm' },
  bank_or_credit_union:{ geo:'service.financial.bank', liq:'amenity:bank' },
  hospital:{ geo:'healthcare.hospital', liq:'amenity:hospital' },
  pharmacy_and_drug_store:{ geo:'healthcare.pharmacy', liq:'amenity:pharmacy' },
  superstore:{ geo:'commercial.supermarket', liq:'shop:supermarket' },
  convenience_store:{ geo:'commercial.convenience', liq:'shop:convenience' },
  hotel:{ geo:'accommodation.hotel', liq:'tourism:hotel' },
  parking:{ geo:'parking', liq:'amenity:parking' },
  food_and_drink:{ geo:'catering', liq:'amenity:restaurant,amenity:cafe,amenity:fast_food,amenity:bar,amenity:food_court' },
  bar:{ geo:'catering.bar', liq:'amenity:bar' },
  fast_food_restaurant:{ geo:'catering.fast_food', liq:'amenity:fast_food' },
  food_court:{ geo:'catering.food_court', liq:'amenity:food_court' },
  shopping:{ geo:'commercial', liq:'shop:*' },
  shopping_mall:{ geo:'commercial.shopping_mall', liq:'shop:mall' },
  market:{ geo:'commercial.marketplace', liq:'amenity:marketplace' },
  laundry_service:{ geo:'commercial.laundry', liq:'shop:laundry' },
  health_care:{ geo:'healthcare', liq:'amenity:doctors,amenity:clinic,amenity:hospital,amenity:pharmacy,amenity:dentist' },
  dental_clinic:{ geo:'healthcare.dentist', liq:'amenity:dentist' },
  gym:{ geo:'leisure.fitness_centre', liq:'leisure:fitness_centre' },
  ev_charging_station:{ geo:'service.vehicle.charging_station', liq:'amenity:charging_station' },
  airport:{ geo:'airport', liq:'airport' },
  train_station:{ geo:'railway_station', liq:'railway:station' },
  education:{ geo:'education', liq:'amenity:school,amenity:college,amenity:university,amenity:library' },
  college_university:{ geo:'education.university', liq:'amenity:university,amenity:college' },
  high_school:{ geo:'education.school', liq:'amenity:school' },
  library:{ geo:'education.library', liq:'amenity:library' },
  community_and_government:{ geo:'office.government', liq:'office:government' },
  police_station:{ geo:'service.police', liq:'amenity:police' },
  fire_station:{ geo:'service.fire_station', liq:'amenity:fire_station' },
  post_office:{ geo:'service.post_office', liq:'amenity:post_office' },
  public_restroom:{ geo:'amenity.toilet', liq:'amenity:toilets' },
};
function nearbyDistKm(lat1, lon1, lat2, lon2){
  const R=6371, dLa=(lat2-lat1)*Math.PI/180, dLo=(lon2-lon1)*Math.PI/180;
  const a=Math.sin(dLa/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLo/2)**2;
  return 2*R*Math.asin(Math.sqrt(a));
}
async function fetchGeoapifyNearby(lat, lon, radiusM, geoCat, limit, env){
  const keys=[env.GEOAPIFY_KEY1, env.GEOAPIFY_KEY2].filter(Boolean);
  for(const key of keys){
    try{
      const u=`https://api.geoapify.com/v2/places?categories=${encodeURIComponent(geoCat)}&filter=circle:${lon},${lat},${radiusM}&bias=proximity:${lon},${lat}&limit=${limit}&apiKey=${encodeURIComponent(key)}`;
      const r=await fetch(u, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(6000) });
      if(!r.ok) continue;
      const j=await r.json();
      const feats=Array.isArray(j.features)?j.features:[];
      if(!feats.length) return [];
      return feats.map(f=>{
        const p=f.properties||{};
        const la=typeof p.lat==='number'?p.lat:(f.geometry&&f.geometry.coordinates?f.geometry.coordinates[1]:null);
        const lo=typeof p.lon==='number'?p.lon:(f.geometry&&f.geometry.coordinates?f.geometry.coordinates[0]:null);
        const dKm=typeof p.distance==='number'?Math.round(p.distance/100)/10:(la!=null&&lo!=null?Math.round(nearbyDistKm(lat, lon, la, lo)*10)/10:null);
        return { name:p.name||'', lat:la, lon:lo, distance_km:dKm, address:p.formatted||'' };
      }).filter(x=>x.name&&x.lat!=null&&x.lon!=null);
    }catch(e){ continue; }
  }
  return null;
}
async function fetchLocationIQNearby(lat, lon, radiusM, liqTag, limit, env){
  const keys=[env.LOCATIONIQ_KEY1, env.LOCATIONIQ_KEY2, env.LOCATIONIQ_KEY3].filter(Boolean);
  for(const key of keys){
    try{
      const u=`https://us1.locationiq.com/v1/nearby?key=${encodeURIComponent(key)}&lat=${lat}&lon=${lon}&tag=${encodeURIComponent(liqTag)}&radius=${radiusM}&limit=${limit}&format=json`;
      const r=await fetch(u, { headers:{ 'Accept':'application/json', 'User-Agent':'DriveKit/1.0 (drive-kit.pages.dev)' }, signal:AbortSignal.timeout(6000) });
      // LocationIQ tra 404 + {"error":"Unable to geocode"} khi KHONG CO
      // ket qua trong ban kinh — do khong phai loi, tra [] chu khong phai
      // chuyen key hay bao 502. (Da test: restaurant/atm 2km -> 404,
      // 5km -> 200 co ket qua; fuel 2km -> 200.)
      if(r.status===404) return [];
      if(!r.ok) continue;
      const j=await r.json();
      const arr=Array.isArray(j)?j:[];
      if(!arr.length) return [];
      return arr.map(p=>{
        const la=parseFloat(p.lat), lo=parseFloat(p.lon);
        const dn=String(p.display_name||'');
        const nm=String(p.name||dn.split(',')[0]||'').trim();
        const dKm=typeof p.distance==='number'?Math.round(p.distance/100)/10:(Number.isFinite(la)&&Number.isFinite(lo)?Math.round(nearbyDistKm(lat, lon, la, lo)*10)/10:null);
        return { name:nm, lat:la, lon:lo, distance_km:dKm, address:dn };
      }).filter(x=>x.name&&Number.isFinite(x.lat)&&Number.isFinite(x.lon));
    }catch(e){ continue; }
  }
  return null;
}
async function handleNearby(p, env){
  const lat=parseFloat(p.get('lat')), lon=parseFloat(p.get('lon')||p.get('lng'));
  let radiusKm=parseFloat(p.get('radius'));
  if(isNaN(radiusKm)||radiusKm<=0) radiusKm=2;
  radiusKm=Math.min(5, Math.max(0.5, radiusKm));
  const radiusM=Math.round(radiusKm*1000);
  const limit=Math.min(50, Math.max(1, parseInt(p.get('limit'))||20));
  const cat=String(p.get('category')||'restaurant').trim();
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180) return json({ error:'invalid lat/lon' }, 400);
  const m=NEARBY_CAT[cat]||{ geo:cat, liq:cat };
  const ck=`nb:${cat}:${Math.round(lat*1000)}_${Math.round(lon*1000)}:${radiusM}:${limit}`;
  if(env.DRIVEKIT_KV){
    try{ const c=await env.DRIVEKIT_KV.get(ck); if(c){ const arr=JSON.parse(c); if(Array.isArray(arr)) return json(arr); } }catch(e){}
  }
  let out=await fetchGeoapifyNearby(lat, lon, radiusM, m.geo, limit, env);
  if(out===null) out=await fetchLocationIQNearby(lat, lon, radiusM, m.liq, limit, env);
  if(out===null) return json({ error:'nearby upstream failed' }, 502);
  if(out.length&&env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(ck, JSON.stringify(out), { expirationTtl:NEARBY_TTL }).catch(()=>{});
  return json(out);
}

/* ============================================================
   HOTELS - LiteAPI (Nuitée) qua Worker, key chi o env (LITEAPI_KEY)
   - GET /api/hotels?city=Da Lat&checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&adults=2&rooms=1&limit=10
     tra [{id,name,stars,rating,reviewCount,address,city,lat,lng,photo,
           cheapest_total,cheapest_per_night,nights,adults,roomCount,
           rooms:[{name,price_total,price_per_night,breakfast,board,maxOccupancy}]}]
     Khong co checkin/checkout thi chi tra danh sach khach san (khong gia).
     Gia la gia RE THAP NHAT cua tung loai phong (VND, da gom thue/phi neu API tra).
     So nguoi 1-30: chia thanh nhieu phong, toi da 3 nguoi/phong (LiteAPI bao
     "no availability" neu 1 phong nhet 4-6 nguoi). Gia tra ve la gia 1 PHONG —
     tong ca doan = gia phong x roomCount. Sap xep: co gia len truoc, khong co
     gia (het phong / khong co gia cho ngay + so nguoi nay) xuong cuoi.
     LiteAPI KHONG tra so phong con lai chinh xac — chi biet con/hết phong
     (co rate = con phong), nen khong hien "con X phong".
   - GET /api/hotel?id=lp... tra chi tiet: anh (toi da 10), mo ta, tien nghi,
     gio checkin/checkout, loai phong tinh (dien tich, so nguoi toi da).
   Cache KV: gia 10 phut (gia live doi nhanh), thong tin tinh 24h.
   ============================================================ */
const HOTEL_RATES_TTL = 600, HOTEL_STATIC_TTL = 24*3600;
function hotelStripHtml(s){
  return String(s||'').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function hotelTotal(arr, currency){
  if(!Array.isArray(arr)) return null;
  const hit = arr.find(x=>x && x.currency===currency) || arr[0];
  return hit && typeof hit.amount==='number' ? hit.amount : null;
}
function hotelBoard(boardType, boardName){
  const t = String(boardType||'').toUpperCase();
  if(t==='BI'||t==='BB'||t==='BEDANDBREAKFAST') return { breakfast:true, board: boardName||'Có ăn sáng' };
  if(t==='HB'||t==='HALFBOARD') return { breakfast:true, board: boardName||'Nửa bữa (sáng + 1 bữa)' };
  if(t==='FB'||t==='FULLBOARD') return { breakfast:true, board: boardName||'Trọn bữa' };
  if(t==='AI'||t==='ALLINCLUSIVE') return { breakfast:true, board: boardName||'Trọn gói' };
  return { breakfast:false, board: boardName||'Không ăn sáng' };
}
async function liteFetchHotels(env, city, limit){
  const key = env.LITEAPI_KEY;
  if(!key) return { error:'missing liteapi key in Worker env' };
  const u = `https://api.liteapi.travel/v3.0/data/hotels?countryCode=VN&cityName=${encodeURIComponent(city)}&limit=${limit}`;
  const r = await fetch(u, { headers:{ 'X-API-Key': key, 'Accept':'application/json' }, signal:AbortSignal.timeout(10000) });
  if(!r.ok) return { error:'liteapi hotels failed', status:r.status };
  const j = await r.json();
  return { hotels: Array.isArray(j.data) ? j.data : [] };
}
async function liteFetchRates(env, ids, checkin, checkout, occupancies, currency){
  const key = env.LITEAPI_KEY;
  const r = await fetch('https://api.liteapi.travel/v3.0/hotels/rates', {
    method:'POST',
    headers:{ 'X-API-Key': key, 'Content-Type':'application/json', 'Accept':'application/json' },
    body: JSON.stringify({ hotelIds: ids, checkin, checkout, currency, guestNationality:'VN', occupancies }),
    signal: AbortSignal.timeout(15000)
  });
  if(!r.ok) return { error:'liteapi rates failed', status:r.status };
  const j = await r.json();
  return { data: Array.isArray(j.data) ? j.data : [] };
}
function hotelMergeRates(hotel, rateEntry, nights, currency){
  const out = { ...hotel };
  const rts = (rateEntry && Array.isArray(rateEntry.roomTypes)) ? rateEntry.roomTypes : [];
  const byName = new Map();
  for(const rt of rts){
    const rates = Array.isArray(rt.rates) ? rt.rates : [];
    for(const rate of rates){
      const total = hotelTotal(rate.retailRate && rate.retailRate.total, currency);
      if(total==null) continue;
      const name = String(rate.name||'Phòng').trim();
      const b = hotelBoard(rate.boardType, rate.boardName);
      const cand = { name, price_total: total, price_per_night: Math.round(total/nights), breakfast: b.breakfast, board: b.board, maxOccupancy: rate.maxOccupancy||null };
      const prev = byName.get(name);
      if(!prev || cand.price_total < prev.price_total) byName.set(name, cand);
    }
  }
  out.rooms = [...byName.values()].sort((a,b)=>a.price_total-b.price_total);
  out.cheapest_total = out.rooms.length ? out.rooms[0].price_total : null;
  out.cheapest_per_night = out.rooms.length ? out.rooms[0].price_per_night : null;
  return out;
}
async function handleHotels(p, env){
  const city = String(p.get('city')||'').trim();
  if(!city) return json({ error:'missing city, vd ?city=Da Lat' }, 400);
  if(!env.LITEAPI_KEY) return json({ error:'missing liteapi key in Worker env' }, 500);
  const checkin = String(p.get('checkin')||''), checkout = String(p.get('checkout')||'');
  // So nguoi 1-30 + tre em 0-10, chia thanh nhieu phong (toi da 3 nguoi
  // lon + 2 tre em/phong — LiteAPI tra loi 2001 "no availability" neu 1
  // phong nhet 4-6 nguoi; 2 nguoi/phong thi co gia. Mac dinh rooms =
  // max(ceil(adults/2), ceil(children/2)). Gia tra ve la gia 1 PHONG, tong
  // cho ca doan = gia phong x so phong (xem hotelAI.html + app.js).
  // Tre em trong LiteAPI: children la MANG TUOI, khong phai so luong
  // (test 2026-12-01: {adults:2, children:[5]} -> 33 roomTypes).
  const adults = Math.min(30, Math.max(1, parseInt(p.get('adults'))||2));
  const children = Math.min(10, Math.max(0, parseInt(p.get('children'))||0));
  let rooms = Math.min(10, Math.max(1, parseInt(p.get('rooms'))||Math.ceil(adults/2)));
  if (rooms * 3 < adults) rooms = Math.min(10, Math.ceil(adults/3));
  if (rooms * 2 < children) rooms = Math.min(10, Math.ceil(children/2));
  const occupancies = [];
  { let remA = adults, remC = children;
    for (let i = 0; i < rooms; i++){ const left = rooms - i;
      const n = Math.min(3, Math.ceil(remA / left));
      const c = Math.min(2, Math.ceil(remC / left));
      const occ = { adults: n };
      if (c > 0) occ.children = Array(c).fill(8); // tuoi mac dinh 8
      occupancies.push(occ); remA -= n; remC -= c; } }
  const limit = Math.min(50, Math.max(1, parseInt(p.get('limit'))||20)); // 2026-12-19: lay nhieu khach san hon, xep gia re len dau de khong toan khach san cao cap
  const currency = 'VND';
  let nights = 0;
  if(checkin && checkout){
    const d1 = new Date(checkin+'T00:00:00Z'), d2 = new Date(checkout+'T00:00:00Z');
    if(isNaN(d1)||isNaN(d2)||d2<=d1) return json({ error:'invalid checkin/checkout' }, 400);
    nights = Math.round((d2-d1)/86400000);
    if(nights>30) return json({ error:'toi da 30 dem' }, 400);
  }
  const ck = `ht:${city.toLowerCase()}:${checkin}:${checkout}:${adults}:${children}:${rooms}:${limit}`;
  if(env.DRIVEKIT_KV){
    try{ const c=await env.DRIVEKIT_KV.get(ck); if(c){ const arr=JSON.parse(c); if(Array.isArray(arr)) return json(arr); } }catch(e){}
  }
  const hres = await liteFetchHotels(env, city, limit);
  if(hres.error) return json({ error:hres.error }, hres.status||502);
  let list = hres.hotels.map(h=>({
    id:h.id, name:h.name||'', stars:h.stars||null, rating:typeof h.rating==='number'?h.rating:null,
    reviewCount:h.reviewCount||null, address:h.address||'', city:h.city||city,
    lat:typeof h.latitude==='number'?h.latitude:null, lng:typeof h.longitude==='number'?h.longitude:null,
    photo:h.main_photo||h.thumbnail||null, cheapest_total:null, cheapest_per_night:null, nights, adults, children, roomCount:rooms, rooms:[]
  })).filter(x=>x.id&&x.name);
  if(nights>0 && list.length){
    const rres = await liteFetchRates(env, list.map(x=>x.id), checkin, checkout, occupancies, currency);
    if(!rres.error){
      const byId = new Map(rres.data.map(d=>[d.hotelId, d]));
      list = list.map(h=>hotelMergeRates(h, byId.get(h.id), nights, currency));
    }
  }
  // Co gia len truoc, khong co gia (het phong / khong co gia cho ngay + so
  // nguoi nay) xuong cuoi — de user khong tuong la loi hien thi.
  list.sort((a,b)=>((a.cheapest_total==null)-(b.cheapest_total==null)) || ((a.cheapest_total||Infinity)-(b.cheapest_total||Infinity)));
  if(env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(ck, JSON.stringify(list), { expirationTtl: HOTEL_RATES_TTL }).catch(()=>{});
  return json(list);
}
async function handleHotelDetail(p, env){
  const id = String(p.get('id')||'').trim();
  if(!id) return json({ error:'missing id, vd ?id=lp4f7ed' }, 400);
  if(!env.LITEAPI_KEY) return json({ error:'missing liteapi key in Worker env' }, 500);
  const ck = `hd:${id}`;
  if(env.DRIVEKIT_KV){
    try{ const c=await env.DRIVEKIT_KV.get(ck); if(c) return json(JSON.parse(c)); }catch(e){}
  }
  const r = await fetch(`https://api.liteapi.travel/v3.0/data/hotel?hotelId=${encodeURIComponent(id)}`, {
    headers:{ 'X-API-Key': env.LITEAPI_KEY, 'Accept':'application/json' }, signal:AbortSignal.timeout(10000)
  });
  if(!r.ok) return json({ error:'liteapi hotel failed', status:r.status }, r.status===404?404:502);
  const j = await r.json();
  const d = j.data||{};
  const out = {
    id:d.id||id, name:d.name||'', stars:d.starRating||null, address:d.address||'', city:d.city||'',
    lat:(d.location&&typeof d.location.latitude==='number')?d.location.latitude:null,
    lng:(d.location&&typeof d.location.longitude==='number')?d.location.longitude:null,
    photo:d.main_photo||d.thumbnail||null,
    photos:((d.hotelImages||[]).map(x=>x.url||x.urlHd).filter(Boolean)).slice(0,10),
    description:hotelStripHtml(d.hotelDescription||'').slice(0,800),
    facilities:((d.facilities||[]).map(x=>x.name).filter(Boolean)).slice(0,20),
    checkin:(d.checkinCheckoutTimes&&d.checkinCheckoutTimes.checkin_start)||'',
    checkout:(d.checkinCheckoutTimes&&d.checkinCheckoutTimes.checkout)||'',
    rooms:((d.rooms||[]).map(x=>({ name:x.name||'', size:x.roomSizeSquare||null, maxOccupancy:x.maxOccupancy||null }))).slice(0,20)
  };
  if(env.DRIVEKIT_KV) env.DRIVEKIT_KV.put(ck, JSON.stringify(out), { expirationTtl: HOTEL_STATIC_TTL }).catch(()=>{});
  return json(out);
}

/* ============================================================
   SECURE STYLE PROXY - MapTiler / TrackAsia qua Worker
   Frontend KHONG bao gio thay key. Key chi nam o env (Cloudflare Secrets).
   - GET /api/style?provider=maptiler|trackasia|satellite -> tra style.json da rewrite ve Worker
   - GET /api/maptiler/*  -> proxy sang api.maptiler.com, Worker tu gan key
   - GET /api/trackasia/* -> proxy sang maps.track-asia.com, Worker tu gan key
   ============================================================ */
async function handleStyle(provider, request, env){
  const origin = new URL(request.url).origin;
  let upstream = '';
  let rewriteFrom = '';
  let rewriteTo = '';
  if(provider === 'maptiler'){
    if(!env.MAPTILER_KEY) return json({ error:'missing maptiler key in Worker env' }, 500);
    upstream = `https://api.maptiler.com/maps/streets-v4/style.json?key=${encodeURIComponent(env.MAPTILER_KEY)}`;
    rewriteFrom = 'https://api.maptiler.com';
    rewriteTo = origin + '/api/maptiler';
  } else if(provider === 'satellite'){
    if(!env.MAPTILER_KEY) return json({ error:'missing maptiler key in Worker env' }, 500);
    upstream = `https://api.maptiler.com/maps/hybrid/style.json?key=${encodeURIComponent(env.MAPTILER_KEY)}`;
    rewriteFrom = 'https://api.maptiler.com';
    rewriteTo = origin + '/api/maptiler';
  } else if(provider === 'trackasia'){
    if(!env.TRACKASIA_KEY) return json({ error:'missing trackasia key in Worker env' }, 500);
    upstream = `https://maps.track-asia.com/styles/v2/streets.json?key=${encodeURIComponent(env.TRACKASIA_KEY)}`;
    rewriteFrom = 'https://maps.track-asia.com';
    rewriteTo = origin + '/api/trackasia';
  } else {
    return json({ error:'unknown provider, use maptiler|trackasia|satellite' }, 400);
  }
  const res = await fetch(upstream);
  if(!res.ok) return json({ error:'style fetch failed', status:res.status }, res.status);
  let text = await res.text();
  // Rewrite moi URL upstream ve Worker proxy + strip bat ky key nao con sot trong style.json
  text = text.split(rewriteFrom).join(rewriteTo);
  text = text.replace(/([?&])key=[^&"'\s]+/g, '$1');
  text = text.replace(/[?&]"/g, '"').replace(/[?&]'/g, "'");
  text = text.replace(/\?&/g, '?');
  return new Response(text, { headers:{ ...CORS, 'Content-Type':'application/json', 'Cache-Control':'public, max-age=3600' } });
}

async function proxyUpstream(base, prefix, key, request){
  const url = new URL(request.url);
  const rest = url.pathname.slice(prefix.length); // giu lai /...
  const upstream = new URL(base + rest);
  for(const [k, v] of url.searchParams){
    if(k.toLowerCase() !== 'key') upstream.searchParams.set(k, v);
  }
  upstream.searchParams.set('key', key);
  const res = await fetch(upstream.toString(), { headers:{ 'Accept': request.headers.get('Accept') || '*/*' } });
  const buf = await res.arrayBuffer();
  const headers = { ...CORS, 'Cache-Control':'public, max-age=86400' };
  const ct = res.headers.get('Content-Type');
  if(ct) headers['Content-Type'] = ct;
  return new Response(buf, { status:res.status, headers });
}

// [v168] Chuoi lon len truoc (truoc khi cat 50): du lieu Overture khong phan biet
// sieu thi that voi tap hoa nho (cung category grocery_store).
const NEARBY_CHAINS = ['lotte','co.opmart','coopmart','big c','mega market','mm mega','aeon','winmart','bach hoa xanh','emart','satra','go!','circle k','gs25','7-eleven','7 eleven','familymart','ministop',"b's mart",'shop&go','highlands','the coffee house','starbucks','phuc long','trung nguyen','pharmacity','long chau','an khang','petrolimex','pvoil'];
function nearbyIsChain(name){
  if(!name) return false;
  let nn = String(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d');
  if(nn.indexOf('big city') !== -1) return false;
  return NEARBY_CHAINS.some(c => nn.indexOf(c) !== -1);
}

// NEARBY ME (D1 places) — GET /api/nearby-me?lat=&lon=&radius_km=5&kinds=gas,coffee
// kinds: loai cach nhau dau phay; de trong = tat ca loai trong D1 nay.
// Tra ve {ok:true, results:[{id,name,lat,lon,kind,dist_km}]} sap theo khoang cach, toi da 50.
/* ===== PLACES PACKS: tim dia diem tu goi tinh, thay truy van D1 =====
   Goi nam tren Tigris qua Worker birthday-maps /api/places/.
   Tra ve null khi goi chua san sang hoac chua co loai duoc hoi (de duong lui D1 chay). */
const PLACES_PACK_BASE = 'https://birthday-maps.worldoftankblizt1234.workers.dev/api/places/';
let _placesManifest = null, _placesManifestAt = 0;
const _placesTileCache = new Map();
async function placesPackManifest() {
  if (_placesManifest && Date.now() - _placesManifestAt < 10 * 60 * 1000) return _placesManifest;
  const res = await fetch(PLACES_PACK_BASE + 'manifest.json');
  if (!res.ok) throw new Error('manifest ' + res.status);
  _placesManifest = await res.json();
  _placesManifestAt = Date.now();
  return _placesManifest;
}
async function placesPackTile(key) {
  if (_placesTileCache.has(key)) return _placesTileCache.get(key);
  const p = (async () => {
    const cacheKey = new Request(PLACES_PACK_BASE + key + '.gz');
    try { const hit = await caches.default.match(cacheKey); if (hit) return await hit.json(); } catch (e) {}
    const res = await fetch(PLACES_PACK_BASE + key + '.gz');
    if (!res.ok) return [];
    const text = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
    const rows = [];
    for (const line of text.split('\n')) {
      if (!line) continue;
      const f = line.split('\t');
      if (f.length < 4) continue;
      rows.push({ name: f[0], lat: (+f[1]) / 1e5, lon: (+f[2]) / 1e5, kind: f[3] });
    }
    try { await caches.default.put(cacheKey, new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' } })); } catch (e) {}
    return rows;
  })().catch(() => []);
  _placesTileCache.set(key, p);
  return p;
}
async function placesPackNearby(lat, lon, radiusKm, kinds) {
  try {
    const man = await placesPackManifest();
    if (!man || !man.tiles) return null;
    if (kinds.length && man.kinds) { for (const k of kinds) { if (!man.kinds[k]) return null; } }
    const cell = man.cell || 0.25;
    const dLat = radiusKm / 111.0;
    const dLon = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
    const keys = [];
    for (let a = Math.floor((lat - dLat) / cell); a <= Math.floor((lat + dLat) / cell); a++) {
      for (let b = Math.floor((lon - dLon) / cell); b <= Math.floor((lon + dLon) / cell); b++) {
        const k = a + '_' + b;
        if (man.tiles[k]) keys.push(k);
      }
    }
    if (!keys.length) return null;
    const kindSet = kinds.length ? new Set(kinds) : null;
    const lists = await Promise.all(keys.map(placesPackTile));
    const R = 6371, toRad = d => d * Math.PI / 180;
    const out = [];
    for (const rows of lists) {
      for (const r of rows) {
        if (kindSet && !kindSet.has(r.kind)) continue;
        const a = Math.sin(toRad(r.lat - lat) / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(r.lat)) * Math.sin(toRad(r.lon - lon) / 2) ** 2;
        const d = 2 * R * Math.asin(Math.sqrt(a));
        if (d <= radiusKm) out.push({ id: null, name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100 });
      }
    }
    out.sort((x, y) => ((nearbyIsChain(y.name) ? 1 : 0) - (nearbyIsChain(x.name) ? 1 : 0)) || (x.dist_km - y.dist_km));
    return out.slice(0, 50);
  } catch (e) {
    return null;
  }
}

async function handleNearbyMe(p, env){
  const lat=parseFloat(p.get('lat')), lon=parseFloat(p.get('lon'));
  let radiusKm=parseFloat(p.get('radius_km')||p.get('radius')||'5');
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180) return json({error:'invalid lat/lon'},400);
  if(!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>50) radiusKm=5;
  const d1=env.DRIVEKIT_D1||env.PLACES_D1;
  if(!d1) return json({error:'d1 not configured'},500);
  const dLat=radiusKm/111.0;
  const dLon=radiusKm/(111.0*Math.cos(lat*Math.PI/180));
  const minLat=lat-dLat, maxLat=lat+dLat, minLon=lon-dLon, maxLon=lon+dLon;
  const kinds=(p.get('kinds')||'').split(',').map(s=>s.trim()).filter(Boolean);
  const packRes = await placesPackNearby(lat, lon, radiusKm, kinds);
  if (packRes) return json({ok:true, results:packRes});
  let rows;
  if(kinds.length){
    const ph=kinds.map(()=>'?').join(',');
    rows=(await d1.prepare(`SELECT id, name, lat, lon, kind FROM places WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? AND kind IN (${ph})`).bind(minLat, maxLat, minLon, maxLon, ...kinds).all()).results||[];
  }else{
    rows=(await d1.prepare(`SELECT id, name, lat, lon, kind FROM places WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?`).bind(minLat, maxLat, minLon, maxLon).all()).results||[];
  }
  const R=6371, toRad=d=>d*Math.PI/180;
  const out=rows.map(r=>{
    const a=Math.sin(toRad(r.lat-lat)/2)**2+Math.cos(toRad(lat))*Math.cos(toRad(r.lat))*Math.sin(toRad(r.lon-lon)/2)**2;
    return {id:r.id, name:r.name, lat:r.lat, lon:r.lon, kind:r.kind, dist_km:Math.round(2*R*Math.asin(Math.sqrt(a))*100)/100};
  }).filter(r=>r.dist_km<=radiusKm).sort((a,b)=>((nearbyIsChain(b.name)?1:0)-(nearbyIsChain(a.name)?1:0))||(a.dist_km-b.dist_km)).slice(0,50);
  return json({ok:true, results:out});
}


// [v369] One cached bundle serves chip, route and deep weather so provider calls stay bounded by area cells.
const DK_WX_CELL = 0.02;
const DK_WX_BUNDLE_TTL = 1800;
const DK_WX_RAIN_TTL = 600;
function dkWxNum(v, fallback = null) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function dkWxCell(lat, lon) {
  const la = Math.floor(lat / DK_WX_CELL) * DK_WX_CELL;
  const lo = Math.floor(lon / DK_WX_CELL) * DK_WX_CELL;
  return {
    key: la.toFixed(2) + '_' + lo.toFixed(2),
    lat: Math.max(-90, Math.min(90, la + DK_WX_CELL / 2)),
    lon: Math.max(-180, Math.min(180, lo + DK_WX_CELL / 2)),
  };
}
function dkWxJson(data, ttl, cacheState) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      ...CORS,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=' + Math.min(ttl, 600) + ', s-maxage=' + ttl,
      'X-DK-Weather-Cache': cacheState || 'miss',
    },
  });
}
async function dkWxCacheGet(key) {
  try {
    const hit = await caches.default.match(new Request('https://weather-cache.drivekit.local/' + key));
    if (!hit) return null;
    return await hit.json();
  } catch (e) { return null; }
}
async function dkWxCachePut(ctx, key, data, ttl) {
  try {
    const response = new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, s-maxage=' + ttl },
    });
    const put = caches.default.put(new Request('https://weather-cache.drivekit.local/' + key), response);
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
  } catch (e) {}
}
async function dkWxFetchJson(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { ...(options || {}), signal: controller.signal });
    if (!response.ok) throw new Error('upstream_' + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}
function dkWxCondition(code, isDay) {
  const c = Number(code) || 1000;
  const suffix = isDay === 0 ? 'n' : 'd';
  if ([1087, 1273, 1276, 1279, 1282].includes(c)) return { id: 211, icon: '11' + suffix };
  if ([1150, 1153, 1168, 1171, 1072].includes(c)) return { id: 300, icon: '09' + suffix };
  if ([1180, 1183, 1186, 1189, 1192, 1195, 1198, 1201].includes(c)) return { id: c >= 1192 ? 502 : 501, icon: '10' + suffix };
  if ([1240, 1243, 1246].includes(c)) return { id: c === 1246 ? 522 : 521, icon: '09' + suffix };
  if ([1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258].includes(c)) return { id: 601, icon: '13' + suffix };
  if ([1069, 1204, 1207, 1210, 1237, 1249, 1252, 1261, 1264].includes(c)) return { id: 611, icon: '13' + suffix };
  if ([1030, 1135, 1147].includes(c)) return { id: 741, icon: '50' + suffix };
  if (c === 1000) return { id: 800, icon: '01' + suffix };
  if (c === 1003) return { id: 801, icon: '02' + suffix };
  if (c === 1006) return { id: 803, icon: '04' + suffix };
  if (c === 1009) return { id: 804, icon: '04' + suffix };
  if (c === 1063) return { id: 500, icon: '10' + suffix };
  return { id: 802, icon: '03' + suffix };
}
function dkWxTzOffset(tzId, epochSec) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tzId || 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(epochSec * 1000));
    const v = {};
    for (const part of parts) v[part.type] = Number(part.value);
    return Math.round(Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second) / 1000 - epochSec);
  } catch (e) { return 25200; }
}
function dkWxAstroEpoch(date, text, offset) {
  const m = String(text || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!date || !m) return null;
  let hour = Number(m[1]) % 12;
  if (/PM/i.test(m[3])) hour += 12;
  const base = Date.parse(date + 'T00:00:00Z') / 1000;
  return Number.isFinite(base) ? base + hour * 3600 + Number(m[2]) * 60 - offset : null;
}
function dkWxWeatherApiBundle(payload) {
  const loc = payload.location || {};
  const cur = payload.current || {};
  const days = (((payload.forecast || {}).forecastday) || []);
  const nowEpoch = dkWxNum(cur.last_updated_epoch, Math.floor(Date.now() / 1000));
  const offset = dkWxTzOffset(loc.tz_id, nowEpoch);
  const today = days[0] || {};
  const astro = today.astro || {};
  const cond = dkWxCondition(cur.condition && cur.condition.code, cur.is_day);
  const air = cur.air_quality || {};
  const richCurrent = {
    temp_c: dkWxNum(cur.temp_c), feelslike_c: dkWxNum(cur.feelslike_c),
    humidity: dkWxNum(cur.humidity), dewpoint_c: dkWxNum(cur.dewpoint_c),
    pressure_mb: dkWxNum(cur.pressure_mb), precip_mm: dkWxNum(cur.precip_mm, 0),
    wind_kph: dkWxNum(cur.wind_kph, 0), gust_kph: dkWxNum(cur.gust_kph),
    wind_degree: dkWxNum(cur.wind_degree), wind_dir: cur.wind_dir || '',
    visibility_km: dkWxNum(cur.vis_km), cloud: dkWxNum(cur.cloud, 0), uv: dkWxNum(cur.uv),
    condition: (cur.condition && cur.condition.text) || '', condition_code: dkWxNum(cur.condition && cur.condition.code), icon: cond.icon, weather_id: cond.id,
    is_day: dkWxNum(cur.is_day, 1), updated_epoch: nowEpoch,
    sunrise_epoch: dkWxAstroEpoch(today.date, astro.sunrise, offset),
    sunset_epoch: dkWxAstroEpoch(today.date, astro.sunset, offset),
    air_quality: {
      pm2_5: dkWxNum(air.pm2_5), pm10: dkWxNum(air.pm10), co: dkWxNum(air.co),
      no2: dkWxNum(air.no2), o3: dkWxNum(air.o3), so2: dkWxNum(air.so2),
      us_epa_index: dkWxNum(air['us-epa-index']),
    },
  };
  const current = {
    coord: { lat: dkWxNum(loc.lat), lon: dkWxNum(loc.lon) },
    weather: [{ id: cond.id, main: richCurrent.condition, description: richCurrent.condition, icon: cond.icon }],
    main: {
      temp: richCurrent.temp_c, feels_like: richCurrent.feelslike_c,
      temp_min: dkWxNum(today.day && today.day.mintemp_c, richCurrent.temp_c),
      temp_max: dkWxNum(today.day && today.day.maxtemp_c, richCurrent.temp_c),
      pressure: richCurrent.pressure_mb, humidity: richCurrent.humidity,
    },
    visibility: richCurrent.visibility_km == null ? null : Math.round(richCurrent.visibility_km * 1000),
    wind: { speed: Math.round((richCurrent.wind_kph / 3.6) * 10) / 10, deg: richCurrent.wind_degree, gust: richCurrent.gust_kph == null ? null : Math.round((richCurrent.gust_kph / 3.6) * 10) / 10 },
    clouds: { all: richCurrent.cloud },
    rain: richCurrent.precip_mm > 0 ? { '1h': richCurrent.precip_mm } : undefined,
    dt: nowEpoch,
    sys: { sunrise: richCurrent.sunrise_epoch, sunset: richCurrent.sunset_epoch },
    timezone: offset,
    name: loc.name || '',
    dk: { source: 'weatherapi', rich: richCurrent },
  };
  const hourly = [];
  const daily = [];
  for (const item of days) {
    const day = item.day || {};
    const dayCond = dkWxCondition(day.condition && day.condition.code, 1);
    daily.push({
      date: item.date, condition: (day.condition && day.condition.text) || '',
      condition_code: dkWxNum(day.condition && day.condition.code), icon: dayCond.icon, weather_id: dayCond.id,
      min_c: dkWxNum(day.mintemp_c), max_c: dkWxNum(day.maxtemp_c), avg_c: dkWxNum(day.avgtemp_c),
      rain_chance: dkWxNum(day.daily_chance_of_rain), rain_mm: dkWxNum(day.totalprecip_mm, 0),
      max_wind_kph: dkWxNum(day.maxwind_kph), avg_humidity: dkWxNum(day.avghumidity), uv: dkWxNum(day.uv),
      sunrise: (item.astro && item.astro.sunrise) || '', sunset: (item.astro && item.astro.sunset) || '',
    });
    for (const hour of (item.hour || [])) {
      const hc = dkWxCondition(hour.condition && hour.condition.code, hour.is_day);
      hourly.push({
        dt: dkWxNum(hour.time_epoch), time: hour.time || '',
        main: {
          temp: dkWxNum(hour.temp_c), feels_like: dkWxNum(hour.feelslike_c),
          temp_min: dkWxNum(hour.temp_c), temp_max: dkWxNum(hour.temp_c),
          pressure: dkWxNum(hour.pressure_mb), humidity: dkWxNum(hour.humidity),
        },
        weather: [{ id: hc.id, main: (hour.condition && hour.condition.text) || '', description: (hour.condition && hour.condition.text) || '', icon: hc.icon }],
        clouds: { all: dkWxNum(hour.cloud, 0) },
        wind: { speed: Math.round(((dkWxNum(hour.wind_kph, 0)) / 3.6) * 10) / 10, deg: dkWxNum(hour.wind_degree), gust: hour.gust_kph == null ? null : Math.round((Number(hour.gust_kph) / 3.6) * 10) / 10 },
        visibility: hour.vis_km == null ? null : Math.round(Number(hour.vis_km) * 1000),
        pop: Math.max(0, Math.min(1, (dkWxNum(hour.chance_of_rain, 0)) / 100)),
        rain: dkWxNum(hour.precip_mm, 0) > 0 ? { '1h': dkWxNum(hour.precip_mm, 0) } : undefined,
        dk: {
          temp_c: dkWxNum(hour.temp_c), feelslike_c: dkWxNum(hour.feelslike_c),
          rain_chance: dkWxNum(hour.chance_of_rain), rain_mm: dkWxNum(hour.precip_mm, 0),
          wind_kph: dkWxNum(hour.wind_kph, 0), gust_kph: dkWxNum(hour.gust_kph),
          humidity: dkWxNum(hour.humidity), uv: dkWxNum(hour.uv), visibility_km: dkWxNum(hour.vis_km),
          condition_code: dkWxNum(hour.condition && hour.condition.code), is_day: dkWxNum(hour.is_day, 1),
        },
      });
    }
  }
  hourly.sort((a, b) => (a.dt || 0) - (b.dt || 0));
  const alerts = (((payload.alerts || {}).alert) || []).map(a => ({
    headline: a.headline || '', event: a.event || '', severity: a.severity || '',
    urgency: a.urgency || '', areas: a.areas || '', effective: a.effective || '',
    expires: a.expires || '', desc: String(a.desc || '').slice(0, 1200),
  }));
  const forecast = {
    cod: '200', message: 0, cnt: hourly.length, list: hourly,
    city: { name: loc.name || '', coord: { lat: dkWxNum(loc.lat), lon: dkWxNum(loc.lon) }, timezone: offset },
    dk: { source: 'weatherapi', daily, alerts },
  };
  const deep = {
    ok: true, source: 'weatherapi', attribution: 'WeatherAPI.com',
    location: { name: loc.name || '', region: loc.region || '', country: loc.country || '', lat: dkWxNum(loc.lat), lon: dkWxNum(loc.lon), tz_id: loc.tz_id || '', localtime: loc.localtime || '' },
    timezone_offset: offset, current: richCurrent, hourly: hourly.map(h => ({ dt: h.dt, time: h.time, condition: h.weather[0].description, icon: h.weather[0].icon, weather_id: h.weather[0].id, ...h.dk })),
    daily, alerts,
  };
  return { source: 'weatherapi', current, forecast, deep };
}
async function dkWxOwmBundle(env, cell) {
  if (!env.OPENWEATHER_KEY) throw new Error('owm_not_configured');
  const base = 'https://api.openweathermap.org/data/2.5/';
  const query = '?lat=' + cell.lat + '&lon=' + cell.lon + '&appid=' + encodeURIComponent(env.OPENWEATHER_KEY) + '&units=metric&lang=vi';
  const pair = await Promise.all([
    dkWxFetchJson(base + 'weather' + query),
    dkWxFetchJson(base + 'forecast' + query),
  ]);
  const current = pair[0];
  const forecast = pair[1];
  current.dk = { source: 'openweathermap', rich: null };
  forecast.dk = { source: 'openweathermap', daily: [], alerts: [] };
  const deep = {
    ok: true, source: 'openweathermap', attribution: 'OpenWeatherMap',
    location: { name: current.name || '', lat: cell.lat, lon: cell.lon },
    timezone_offset: dkWxNum(current.timezone, 25200),
    current: {
      temp_c: dkWxNum(current.main && current.main.temp), feelslike_c: dkWxNum(current.main && current.main.feels_like),
      humidity: dkWxNum(current.main && current.main.humidity), pressure_mb: dkWxNum(current.main && current.main.pressure),
      precip_mm: dkWxNum(current.rain && current.rain['1h'], 0),
      wind_kph: Math.round((dkWxNum(current.wind && current.wind.speed, 0) * 3.6) * 10) / 10,
      gust_kph: current.wind && current.wind.gust != null ? Math.round(Number(current.wind.gust) * 36) / 10 : null,
      wind_degree: dkWxNum(current.wind && current.wind.deg), visibility_km: current.visibility == null ? null : Number(current.visibility) / 1000,
      cloud: dkWxNum(current.clouds && current.clouds.all, 0), uv: null,
      condition: (current.weather && current.weather[0] && current.weather[0].description) || '',
      updated_epoch: dkWxNum(current.dt), sunrise_epoch: dkWxNum(current.sys && current.sys.sunrise),
      sunset_epoch: dkWxNum(current.sys && current.sys.sunset), air_quality: {},
    },
    hourly: (forecast.list || []).map(h => ({
      dt: h.dt, condition: (h.weather && h.weather[0] && h.weather[0].description) || '',
      icon: (h.weather && h.weather[0] && h.weather[0].icon) || '01d',
      weather_id: (h.weather && h.weather[0] && h.weather[0].id) || 800,
      temp_c: dkWxNum(h.main && h.main.temp), feelslike_c: dkWxNum(h.main && h.main.feels_like),
      rain_chance: Math.round((dkWxNum(h.pop, 0)) * 100), rain_mm: dkWxNum(h.rain && h.rain['3h'], 0),
      wind_kph: Math.round((dkWxNum(h.wind && h.wind.speed, 0) * 3.6) * 10) / 10,
      humidity: dkWxNum(h.main && h.main.humidity),
    })),
    daily: [], alerts: [],
  };
  return { source: 'openweathermap', current, forecast, deep };
}
async function dkWxBundle(env, ctx, lat, lon) {
  const cell = dkWxCell(lat, lon);
  const cacheKey = 'bundle-v369/' + cell.key;
  const hit = await dkWxCacheGet(cacheKey);
  if (hit && hit.current && hit.forecast && hit.deep) return { bundle: hit, cache: 'hit' };
  let bundle = null;
  if (env.WEATHERAPI_KEY) {
    try {
      const url = 'https://api.weatherapi.com/v1/forecast.json?key=' + encodeURIComponent(env.WEATHERAPI_KEY)
        + '&q=' + encodeURIComponent(cell.lat + ',' + cell.lon) + '&days=3&aqi=yes&alerts=yes&lang=vi';
      bundle = dkWxWeatherApiBundle(await dkWxFetchJson(url, { headers: { 'User-Agent': 'DriveKit-Weather/1.0' } }));
    } catch (e) { bundle = null; }
  }
  if (!bundle) bundle = await dkWxOwmBundle(env, cell);
  await dkWxCachePut(ctx, cacheKey, bundle, bundle.source === 'weatherapi' ? DK_WX_BUNDLE_TTL : 600);
  return { bundle, cache: 'miss' };
}
async function dkWxRain(env, ctx, lat, lon) {
  const cell = dkWxCell(lat, lon);
  const cacheKey = 'rain-v369/' + cell.key;
  const hit = await dkWxCacheGet(cacheKey);
  if (hit && hit.ok) return { data: hit, cache: 'hit' };
  if (!env.RAINBOW_API_KEY) throw new Error('rainbow_not_configured');
  const url = 'https://api.rainbow.ai/nowcast/v1/precip-global/' + cell.lon + '/' + cell.lat;
  const payload = await dkWxFetchJson(url, {
    headers: { 'Ocp-Apim-Subscription-Key': env.RAINBOW_API_KEY, 'User-Agent': 'DriveKit-Weather/1.0' },
  });
  const rows = (Array.isArray(payload.forecast) ? payload.forecast : [])
    .filter(r => r && Number.isFinite(Number(r.timestampBegin)))
    .sort((a, b) => Number(a.timestampBegin) - Number(b.timestampBegin));
  if (!rows.length) throw new Error('rainbow_no_data');
  const start = Number(rows[0].timestampBegin);
  const rates = rows.map(r => Math.max(0, dkWxNum(r.precipRate, 0)));
  const threshold = 0.1;
  const firstRainIndex = rates.findIndex(rate => rate >= threshold);
  let lastRainIndex = -1;
  for (let i = rates.length - 1; i >= 0; i--) if (rates[i] >= threshold) { lastRainIndex = i; break; }
  let peakIndex = 0;
  for (let i = 1; i < rates.length; i++) if (rates[i] > rates[peakIndex]) peakIndex = i;
  const totalMm = minutes => Math.round(rates.slice(0, minutes).reduce((sum, rate) => sum + rate / 60, 0) * 100) / 100;
  const data = {
    ok: true, source: 'rainbow', attribution: 'Rainbow.ai',
    generated_epoch: start, horizon_minutes: rows.length,
    currently_raining: rates[0] >= threshold,
    first_rain_in_minutes: firstRainIndex < 0 ? null : Math.max(0, Math.round((Number(rows[firstRainIndex].timestampBegin) - start) / 60)),
    rain_until_minutes: lastRainIndex < 0 ? null : Math.max(0, Math.round((Number(rows[lastRainIndex].timestampEnd || rows[lastRainIndex].timestampBegin) - start) / 60)),
    rainy_minutes: rates.filter(rate => rate >= threshold).length,
    peak_rate_mm_h: Math.round(rates[peakIndex] * 100) / 100,
    peak_in_minutes: Math.max(0, Math.round((Number(rows[peakIndex].timestampBegin) - start) / 60)),
    total_next_60_mm: totalMm(60), total_next_240_mm: totalMm(240),
    summary: payload.summary || null,
    points: rows.filter((_, i) => i % 5 === 0).map((r, i) => ({
      minute: i * 5, rate_mm_h: Math.round(rates[i * 5] * 100) / 100, type: r.precipType || 'rain',
    })),
  };
  await dkWxCachePut(ctx, cacheKey, data, DK_WX_RAIN_TTL);
  return { data, cache: 'miss' };
}
function dkWxClientAllowed(request) {
  const client = request.headers.get('X-DriveKit-Client') || '';
  const origin = request.headers.get('Origin') || '';
  return client.startsWith('weather-v369')
    || origin === 'https://drive-kit.pages.dev'
    || origin === 'https://localhost'
    || origin === 'https://worldoftankblizt1234-wq.github.io';
}
async function dkWxHandle(request, env, ctx, path, p) {
  const lat = parseFloat(p.get('lat'));
  const lon = parseFloat(p.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return json({ error: 'invalid lat/lon' }, 400);
  }
  try {
    if (path === '/api/weather/rain') {
      if (!dkWxClientAllowed(request)) return json({ error: 'weather client required' }, 403);
      const result = await dkWxRain(env, ctx, lat, lon);
      return dkWxJson(result.data, DK_WX_RAIN_TTL, result.cache);
    }
    if (path === '/api/weather/deep' && !dkWxClientAllowed(request)) {
      return json({ error: 'weather client required' }, 403);
    }
    const result = await dkWxBundle(env, ctx, lat, lon);
    const ttl = result.bundle.source === 'weatherapi' ? DK_WX_BUNDLE_TTL : 600;
    if (path === '/api/weather/current') return dkWxJson(result.bundle.current, ttl, result.cache);
    if (path === '/api/weather/forecast') return dkWxJson(result.bundle.forecast, ttl, result.cache);
    if (path === '/api/weather/deep') return dkWxJson(result.bundle.deep, ttl, result.cache);
    return json({ error: 'weather route not found' }, 404);
  } catch (e) {
    return json({ error: 'weather upstream failed' }, 502);
  }
}

export default {
  async fetch(request, env, ctx){
    if(request.method==='OPTIONS') return new Response(null, {
      headers:CORS
    });
    const url=new URL(request.url);
    const path=url.pathname;
    const p=url.searchParams;
    try{
      if(path==='/api/weather/current'||path==='/api/weather/forecast'||path==='/api/weather/deep'||path==='/api/weather/rain'){
        return await dkWxHandle(request, env, ctx, path, p);
      }
      if(path==='/api/search'){
        const lat=parseFloat(p.get('lat')), lng=parseFloat(p.get('lng')), radius=parseInt(p.get('radius'));
        return await handleSearch(p.get('q'), env, isNaN(lat)?null:lat, isNaN(lng)?null:lng, isNaN(radius)?null:radius);
      }
      if(path==='/api/route'){
        const from={
          lat:parseFloat(p.get('fromLat')), lng:parseFloat(p.get('fromLng'))
        };
        const to={
          lat:parseFloat(p.get('toLat')), lng:parseFloat(p.get('toLng'))
        };
        const mode=p.get('mode')||'driving';
        const nocache=p.get('nocache')==='1';
        const seats=p.get('seats')?parseInt(p.get('seats')):null;
        const axles=p.get('axles')?parseInt(p.get('axles')):null;
        const bus_type=p.get('bus_type')||null;
        // [v147] Can nang xe tai (tan) + kich thuoc (m) + container (none|under40|from40).
        const weight=p.get('weight')?parseFloat(p.get('weight')):null;
        const length=p.get('length')?parseFloat(p.get('length')):null;
        const width=p.get('width')?parseFloat(p.get('width')):null;
        const height=p.get('height')?parseFloat(p.get('height')):null;
        const container=p.get('container')||null;
        const specs=(seats||axles||bus_type||weight||length||width||height||container)?{
          seats, axles, bus_type, weight, length, width, height, container
        }:null;
        if([from.lat, from.lng, to.lat, to.lng].some(isNaN)) return json({
          error:'invalid coords'
        }, 400);
        return await handleRoute(from, to, mode, env, nocache, specs);
      }
      if(path==='/api/geocode'){
        const lat=parseFloat(p.get('lat')), lng=parseFloat(p.get('lng'));
        if(isNaN(lat)||isNaN(lng)) return json({
          error:'invalid coords'
        }, 400);
        return await handleGeocode(lat, lng, env);
      }
      if(path==='/api/nearby'){
        return await handleNearby(p, env);
      }
      if(path==='/api/nearby-me'){
        return await handleNearbyMe(p, env);
      }
      if(path==='/api/hotels'){
        return await handleHotels(p, env);
      }
      if(path==='/api/hotel'){
        return await handleHotelDetail(p, env);
      }
      if(path.startsWith('/api/mapillary-tiles/')){
        const parts=path.split('/');
        return await handleMapillaryTile(parseInt(parts[3]), parseInt(parts[4]), parseInt(parts[5]), env);
      }
      if(path.startsWith('/api/mapillary-graph/')){
        return await handleMapillaryGraph(path, url, env);
      }
      if(path.startsWith('/api/mapillary-coverage/')){
        const parts=path.split('/');
        return await handleMapillaryCoverage(parseInt(parts[3]), parseInt(parts[4]), parseInt(parts[5]), env);
      }
      if(path==='/api/signs'){
        return await handleMapillarySigns(p, env);
      }
      if(path==='/warnings'&&request.method==='GET'){
        const minLat=parseFloat(p.get('minLat')), maxLat=parseFloat(p.get('maxLat'));
        const minLng=parseFloat(p.get('minLng')), maxLng=parseFloat(p.get('maxLng'));
        if([minLat, maxLat, minLng, maxLng].some(isNaN)) return json({
          error:'invalid bounds'
        }, 400);
        const {
          results
        }
        =await env.DRIVEKIT_D1.prepare(`SELECT id, type, lat, lng, speed, created_at FROM static_warnings WHERE lat BETWEEN ?1 AND ?2 AND lng BETWEEN ?3 AND ?4 AND expires_at > ?5`).bind(minLat, maxLat, minLng, maxLng, Date.now()).all();
        return json({
          warnings:results
        });
      }
      if(path==='/warnings'&&request.method==='POST'){
        const b=await request.json();
        if(!['speed_limit', 'speed_camera', 'penalty_camera', 'camera'].includes(b.type)) return json({
          error:'invalid type'
        }, 400);
        const now=Date.now();
        const res=await env.DRIVEKIT_D1.prepare(`INSERT INTO static_warnings (type, lat, lng, speed, created_by_uid, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`).bind(b.type, b.lat, b.lng, b.speed||null, b.uid||null, now, now+WARNING_TTL*1000).run();
        return json({
          ok:true, id:res.meta.last_row_id
        });
      }
      if(path==='/warnings'&&request.method==='PUT'){
        const b=await request.json();
        if(!b.id) return json({
          error:'missing id'
        }, 400);
        await env.DRIVEKIT_D1.prepare(`UPDATE static_warnings SET type=?, lat=?, lng=?, speed=? WHERE id=?`).bind(b.type, b.lat, b.lng, b.speed||null, b.id).run();
        return json({
          ok:true
        });
      }
      if(path==='/warnings'&&request.method==='DELETE'){
        const id=p.get('id');
        if(!id) return json({
          error:'missing id'
        }, 400);
        await env.DRIVEKIT_D1.prepare(`DELETE FROM static_warnings WHERE id=?`).bind(id).run();
        return json({
          ok:true
        });
      }
      if(path.startsWith('/api/traffic-vec/')){
        const m = path.match(/^\/api\/traffic-vec\/(\d+)\/(\d+)\/(\d+)\.pbf$/);
        if(m) return handleTrafficVectorTile(+m[1], +m[2], +m[3], env);
        return new Response(null, { status: 204, headers: CORS });
      }
      if(path.startsWith('/api/traffic/')){
        const parts = path.split('/');
        return await handleTrafficTile(parseInt(parts[3]), parseInt(parts[4]), parseInt(parts[5]), env);
      }
      if(path==='/api/style'){
        return await handleStyle(p.get('provider')||'trackasia', request, env);
      }
      if(path.startsWith('/api/maptiler/')){
        if(!env.MAPTILER_KEY) return json({ error:'missing maptiler key in Worker env' }, 500);
        return await proxyUpstream('https://api.maptiler.com', '/api/maptiler', env.MAPTILER_KEY, request);
      }
      if(path.startsWith('/api/trackasia/')){
        if(!env.TRACKASIA_KEY) return json({ error:'missing trackasia key in Worker env' }, 500);
        return await proxyUpstream('https://maps.track-asia.com', '/api/trackasia', env.TRACKASIA_KEY, request);
      }
      // [v134] Google Calendar: doi OAuth code lay refresh_token (luu KV),
      // va tao su kien tren lich chinh cua user.
      if(path==='/api/calendar/exchange'&&request.method==='POST'){
        const b = await request.json().catch(() => ({}));
        const code = String(b.code || ''), uid = String(b.uid || ''), idToken = String(b.idToken || '');
        if(!code || !uid) return json({ ok:false, error:'missing code/uid' }, 400);
        /* [v377] Refresh token luu theo uid da xac minh tu Firebase ID token, khong tin uid trong body. */
        const verifiedUid = await verifyFirebaseIdToken(idToken);
        if(!verifiedUid || verifiedUid !== uid) return json({ ok:false, error:'invalid_token' }, 401);
        if(!env.GOOGLE_CALENDAR_CLIENT_SECRET) return json({ ok:false, error:'calendar not configured' }, 500);
        try{
          const r = await fetch('https://oauth2.googleapis.com/token', {
            method:'POST',
            headers:{ 'Content-Type':'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type:'authorization_code', code, client_id:GCAL_CLIENT_ID, client_secret:env.GOOGLE_CALENDAR_CLIENT_SECRET, redirect_uri:GCAL_REDIRECT_URI })
          });
          const j = await r.json().catch(() => ({}));
          if(!r.ok || !j.access_token) return json({ ok:false, error:'token_exchange_failed', detail:(j && j.error) || '' }, 502);
          const scopes = String(j.scope || '').split(' ').filter(Boolean);
          if(scopes.length && !scopes.includes('https://www.googleapis.com/auth/calendar.events')){
            return json({ ok:false, error:'calendar_scope_missing', hasRefresh:false }, 403);
          }
          /* [v377] Khong co refresh token moi: con token cu thi dung tiep, khong thi luu access token ngan han de tao lich ngay. */
          if(j.refresh_token && env.DRIVEKIT_KV){
            await env.DRIVEKIT_KV.put('gcal_refresh_' + uid, j.refresh_token);
            return json({ ok:true, hasRefresh:true, stored:true });
          }
          if(env.DRIVEKIT_KV && await env.DRIVEKIT_KV.get('gcal_refresh_' + uid)){
            return json({ ok:true, hasRefresh:true, stored:true, keptOld:true });
          }
          if(env.DRIVEKIT_KV){
            const ttl = Math.max(60, Math.min(3300, (Number(j.expires_in) || 3600) - 120));
            await env.DRIVEKIT_KV.put('gcal_access_' + uid, j.access_token, { expirationTtl: ttl });
            return json({ ok:true, hasRefresh:false, accessOnly:true, stored:true });
          }
          return json({ ok:false, error:'no_refresh_token', hasRefresh:false }, 502);
        }catch(e){ return json({ ok:false, error:'exchange failed: ' + e.message }, 502); }
      }
      /* [v375] Trang thai va ngat ket noi phai xac minh ID token nhu doc lich, vi token nam o KV theo uid. */
      if((path==='/api/calendar/status'||path==='/api/calendar/disconnect')&&request.method==='POST'){
        const b = await request.json().catch(() => ({}));
        const uid = String(b.uid || ''), idToken = String(b.idToken || '');
        if(!uid || !idToken) return json({ ok:false, error:'missing uid/idToken' }, 400);
        const verifiedUid = await verifyFirebaseIdToken(idToken);
        if(!verifiedUid || verifiedUid !== uid) return json({ ok:false, error:'invalid_token' }, 401);
        if(!env.DRIVEKIT_KV) return json({ ok:false, error:'kv not configured' }, 500);
        const refresh = await env.DRIVEKIT_KV.get('gcal_refresh_' + uid);
        const accessOnly = refresh ? null : await env.DRIVEKIT_KV.get('gcal_access_' + uid);
        if(path==='/api/calendar/status') return json({ ok:true, connected: !!(refresh || accessOnly), reason: refresh ? 'token_present' : (accessOnly ? 'access_token_only' : 'no_token') });
        if(refresh || accessOnly){
          try{
            await fetch('https://oauth2.googleapis.com/revoke', {
              method:'POST', headers:{ 'Content-Type':'application/x-www-form-urlencoded' },
              body: new URLSearchParams({ token: refresh || accessOnly })
            });
          }catch(e){}
          await env.DRIVEKIT_KV.delete('gcal_refresh_' + uid);
          await env.DRIVEKIT_KV.delete('gcal_access_' + uid);
        }
        return json({ ok:true, connected:false });
      }
      /* [v362] Doc lich phai xac minh ID token vi uid trong body khong du de chung minh chu tai khoan. */
      if(path==='/api/calendar/list'&&request.method==='POST'){
        const b = await request.json().catch(() => ({}));
        const uid = String(b.uid || ''), idToken = String(b.idToken || '');
        if(!uid || !idToken) return json({ ok:false, error:'missing uid/idToken' }, 400);
        const verifiedUid = await verifyFirebaseIdToken(idToken);
        if(!verifiedUid || verifiedUid !== uid) return json({ ok:false, error:'invalid_token' }, 401);
        try{
          const tok = await gcalAccessToken(env, uid);
          if(tok.error) return json({ ok:false, error:tok.error }, tok.status || 502);
          const tj = { access_token: tok.access };
          const timeMin = b.timeMin && !isNaN(Date.parse(b.timeMin)) ? new Date(b.timeMin).toISOString() : new Date().toISOString();
          const timeMax = b.timeMax && !isNaN(Date.parse(b.timeMax)) ? new Date(b.timeMax).toISOString() : new Date(Date.now() + 7*86400000).toISOString();
          const maxResults = Math.min(50, Math.max(1, parseInt(b.maxResults) || 10));
          const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime'
            + '&timeMin=' + encodeURIComponent(timeMin) + '&timeMax=' + encodeURIComponent(timeMax) + '&maxResults=' + maxResults;
          const er = await fetch(url, { headers:{ 'Authorization':'Bearer ' + tj.access_token } });
          const ej = await er.json().catch(() => ({}));
          if(!er.ok) return json({ ok:false, error:(ej && ej.error && ej.error.message) || ('HTTP ' + er.status) }, 502);
          const events = (ej.items || []).map(ev => ({
            id: ev.id, summary: ev.summary || 'Sự kiện', location: ev.location || '',
            start: (ev.start && (ev.start.dateTime || ev.start.date)) || '',
            end: (ev.end && (ev.end.dateTime || ev.end.date)) || '',
            htmlLink: ev.htmlLink || ''
          }));
          return json({ ok:true, events });
        }catch(e){ return json({ ok:false, error:'list failed: ' + e.message }, 502); }
      }
      if(path==='/api/calendar/save'&&request.method==='POST'){
        const b = await request.json().catch(() => ({}));
        const uid = String(b.uid || '');
        const events = Array.isArray(b.events) ? b.events : [];
        if(!uid || !events.length) return json({ ok:false, error:'missing uid/events' }, 400);
        try{
          const tok = await gcalAccessToken(env, uid);
          if(tok.error) return json({ ok:false, error:tok.error }, tok.status || 502);
          const access = tok.access;
          let created = 0, failed = 0;
          const errors = [];
          const eventIds = [];
          for (const ev of events.slice(0, 100)){
            const body = {
              summary: String(ev.summary || 'Sự kiện').slice(0, 200),
              description: String(ev.description || '').slice(0, 2000),
              location: String(ev.location || ''),
              start: { dateTime: ev.start, timeZone:'Asia/Ho_Chi_Minh' },
              end: { dateTime: ev.end, timeZone:'Asia/Ho_Chi_Minh' }
            };
            try{
              const cr = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
                method:'POST',
                headers:{ 'Authorization':'Bearer ' + access, 'Content-Type':'application/json' },
                body: JSON.stringify(body)
              });
              if (cr.ok){
                created++;
                try{ const cj = await cr.json(); if (cj && cj.id) eventIds.push(cj.id); }catch(e){}
              }
              else {
                failed++;
                const ej = await cr.json().catch(() => ({}));
                if (errors.length < 3) errors.push((ej && ej.error && ej.error.message) || ('HTTP ' + cr.status));
              }
            }catch(e){ failed++; if (errors.length < 3) errors.push(e.message); }
          }
          return json({ ok: failed === 0, created, failed, errors, eventIds });
        }catch(e){ return json({ ok:false, error:'save failed: ' + e.message }, 502); }
      }
      // [v140] Xoa su kien Calendar da tao: POST {uid, eventIds[]} ->
      // DELETE tung su kien qua Calendar v3. Can eventIds (tra ve luc
      // tao o /api/calendar/save) de biet su kien nao can xoa.
      if(path==='/api/calendar/delete'&&request.method==='POST'){
        const b = await request.json().catch(() => ({}));
        const uid = String(b.uid || '');
        const eventIds = Array.isArray(b.eventIds) ? b.eventIds.filter(x => typeof x === 'string' && x) : [];
        if(!uid || !eventIds.length) return json({ ok:false, error:'missing uid/eventIds' }, 400);
        try{
          const tok = await gcalAccessToken(env, uid);
          if(tok.error) return json({ ok:false, error:tok.error }, tok.status || 502);
          const access = tok.access;
          let deleted = 0, failed = 0;
          for (const id of eventIds.slice(0, 100)){
            try{
              const dr = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events/' + encodeURIComponent(id), {
                method:'DELETE',
                headers:{ 'Authorization':'Bearer ' + access }
              });
              if (dr.status === 204 || dr.ok) deleted++;
              else failed++;
            }catch(e){ failed++; }
          }
          return json({ ok: failed === 0, deleted, failed });
        }catch(e){ return json({ ok:false, error:'delete failed: ' + e.message }, 502); }
      }
      if(path==='/'){
        return json({
          ok:true, valhalla_url:env.VALHALLA_URL||DEFAULT_VALHALLA_URL, d1:!!env.DRIVEKIT_D1, kv:!!env.DRIVEKIT_KV, duckdb_search:!!env.DUCKDB_SEARCH_URL, mapillary:!!getMapillaryToken(env), search_sources:['tomtom', 'duckdb', 'photon', 'maptiler']
        });
      }
      return json({
        error:'not found', path
      }, 404);
    } catch(e){
      return json({
        error:e.message
      }, 500);
    }
  }
};
