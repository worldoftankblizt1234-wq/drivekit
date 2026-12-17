/* [v311] Dia danh dung bang ma: ti le that theo met, mat tien cuc bo huong +z, chi nap khi bat Nha 3D. */
let THREE, day, sceneRef;
export function dkLmBuild(three, dayVal, scene, id) {
  THREE = three; day = dayVal; sceneRef = scene; _mats = {};
  var builders = { lang: buildLang, dinh: buildDinh, benthanh: buildBenThanh, ducba: buildNotreDame,
    caurong: buildDragonBridge, motcot: buildOnePillar, thaprua: buildThapRua, ngomon: buildNgoMon,
    thienmu: buildThienMu, truongtien: buildTruongTien, chuacau: buildChuaCau, cauvang: buildCauVang,
    landmark81: buildLandmark81, bitexco: buildBitexco, toathanh: buildToaThanh, ninhkieu: buildNinhKieu,
    muicamau: buildMuiCaMau, lungcu: buildLungCu,
    longbien: buildLongBien, nhahat: buildNhaHatHaiPhong, baichay: buildBaiChay, hoangvanthu: buildHoangVanThu,
    baidinh: buildBaiDinh, sapa: buildNhaThoSaPa, huunghi: buildHuuNghi, hamrong: buildHamRong,
    hienluong: buildHienLuong, ponagar: buildPonagar, gadalat: buildGaDaLat, cantho: buildCanTho };
  if (builders[id]) builders[id]();
}
// Mo hinh rieng tung dia danh: mat tien huong +z cuc bo, nhom xoay theo huong that.
let _mats={};
function _mat(col,opts={}){
  const key=col+JSON.stringify(opts);
  if(!_mats[key])_mats[key]=new THREE.MeshStandardMaterial({color:col,roughness:opts.rough??0.78,metalness:opts.metal??0.04,
    emissive:opts.emissive||0x000000,emissiveIntensity:opts.ei||0,map:opts.map||null,emissiveMap:opts.emissiveMap||null,
    transparent:!!opts.transparent,opacity:opts.opacity??1,side:opts.double?THREE.DoubleSide:THREE.FrontSide});
  return _mats[key];
}
function _box(g,w,h,d,x,y,z,col,opts={}){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),opts.mat||_mat(col,opts));
  m.position.set(x,y,z);if(opts.ry)m.rotation.y=opts.ry;if(opts.rx)m.rotation.x=opts.rx;
  m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _cyl(g,r,h,x,y,z,col,opts={}){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(opts.r2??r,r,h,opts.seg||20),opts.mat||_mat(col,opts));
  m.position.set(x,y,z);m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _plane(g,w,h,x,y,z,tex,opts={}){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,roughness:0.7,
    emissive:opts.emissive||0x000000,emissiveIntensity:opts.ei||0,emissiveMap:opts.emissiveMap||(opts.emissive?tex:null),side:THREE.DoubleSide}));
  m.position.set(x,y,z);if(opts.ry)m.rotation.y=opts.ry;g.add(m);return m;
}
function _canvasTex(w,h,draw,rx=1,ry=1){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function _lamp(g,x,z,h=5.5){
  _cyl(g,0.09,h,x,h/2,z,'#334155',{seg:8});
  const s=new THREE.Mesh(new THREE.SphereGeometry(0.42,14,10),
    _mat(day?'#fff7d6':'#ffd166',{emissive:0xffb703,ei:day?0.25:2.4}));
  s.position.set(x,h+0.3,z);g.add(s);
}
function buildLang(){
  const g=new THREE.Group();g.rotation.y=Math.PI/2;sceneRef.add(g);
  const stone=day?'#c9c4b8':'#9aa3ae', stone2=day?'#8f8a80':'#6d7682', dark=day?'#5d5a55':'#454a52',
        panel=day?'#a85b3f':'#7c4630', plaza=day?'#e6ddcb':'#4a4258', grass=day?'#2fbf71':'#0e9f7a';
  _box(g,150,0.4,110,0,0.2,78,plaza,{noShadow:true});
  _box(g,34,0.55,100,-52,0.28,78,grass,{noShadow:true});
  _box(g,34,0.55,100,52,0.28,78,grass,{noShadow:true});
  for(const x of[-20,20])for(const z of[40,66,92,116])_lamp(g,x,z);
  // De bac da xam dam cao, ba cap nhu anh that.
  _box(g,64,2.2,50,0,1.1,0,dark);_box(g,58,2.2,44,0,3.3,0,stone2);_box(g,52,2.4,38,0,5.6,0,dark);
  _plane(g,10,5.4,0,3.2,25.06,_canvasTex(128,128,(x,w,h)=>{x.fillStyle='#3a2418';x.fillRect(0,0,w,h);
    x.fillStyle='#5d3420';x.fillRect(14,8,w-28,h-8);x.fillStyle='#2a1a10';x.fillRect(w/2-2,8,4,h);}));
  // Than tren: panel nau do giua cac cot vuong da sang.
  _box(g,41,7.6,31,0,10.6,0,panel);
  const cols=[];
  for(let i=0;i<=6;i++){const x=-19.5+i*6.5;cols.push([x,16],[x,-16]);}
  for(let i=1;i<5;i++){const z=-16+i*6.4;cols.push([-20.5,z],[20.5,z]);}
  for(const[x,z]of cols)_box(g,2.6,7.6,2.6,x,10.6,z,stone);
  // Dai chu hai dong mau do dam tren diem mai.
  _box(g,46,2.6,36,0,15.7,0,stone);
  _plane(g,30,2.5,0,15.7,18.06,_canvasTex(1024,96,(x,w,h)=>{
    x.fillStyle=day?'#c9c4b8':'#8d97a5';x.fillRect(0,0,w,h);x.fillStyle='#7a2e22';
    x.textAlign='center';x.font='bold 30px Georgia,serif';x.fillText('CHỦ TỊCH',w/2,34);
    x.font='bold 46px Georgia,serif';x.fillText('HỒ-CHI-MINH',w/2,82);}),
    {emissive:day?0:0xffc37a,ei:day?0:0.3});
  _box(g,42,1.1,32,0,17.55,0,stone2);
  _box(g,36,1.6,27,0,18.9,0,stone);
  _box(g,30,1.4,22,0,20.4,0,stone2);
  _box(g,24,0.9,17,0,21.55,0,stone);
}
function buildDinh(){
  const g=new THREE.Group();g.rotation.y=Math.PI*0.75;sceneRef.add(g);
  const white=day?'#f4f1e8':'#d9d2c2', grey=day?'#b9b4a6':'#8d887a', dark=day?'#4a4a48':'#33363c',
        lawn=day?'#35c759':'#0da678', path=day?'#e8e0cc':'#6b5d75', water=day?'#7fd4e8':'#00d4ff';
  _box(g,190,0.4,130,0,0.2,88,lawn,{noShadow:true});
  _box(g,14,0.55,130,0,0.28,88,path,{noShadow:true});
  for(const x of[-70,-52,52,70])for(const z of[46,76,106])_lamp(g,x,z,6);
  // Dai phun nuoc thap, vien hedges xanh nhu anh that.
  _cyl(g,13,0.8,0,0.4,62,day?'#1e9e57':'#087f5f',{seg:36});
  _cyl(g,11,0.5,0,0.75,62,water,{seg:36,emissive:day?0x0077b6:0x00b4d8,ei:day?0.2:1,rough:0.25});
  _cyl(g,0.8,2,0,1.6,62,grey,{seg:14});
  const jet=new THREE.Mesh(new THREE.ConeGeometry(3.4,8,20,1,true),
    _mat('#e8fbff',{transparent:true,opacity:0.5,emissive:0x90e0ef,ei:day?0.2:0.9,double:true,noShadow:true}));
  jet.position.set(0,6.5,62);g.add(jet);
  _box(g,96,1.2,46,0,0.6,0,grey);
  // Tang tret lui sau, toi mau.
  _box(g,90,3.4,38,0,2.9,-1,dark);
  // Than chinh trang, lam chi o khoang giua.
  _box(g,92,13,38,0,11.1,0,white);
  const latTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle='#e9e4d4';x.fillRect(0,0,w,h);x.strokeStyle='#8a8474';x.lineWidth=6;
    for(let i=-4;i<9;i++){x.beginPath();x.moveTo(i*42,0);x.lineTo(i*42+110,h);x.stroke();
      x.beginPath();x.moveTo(i*42+110,0);x.lineTo(i*42,h);x.stroke();}
  },6,1.6);
  _plane(g,52,12.4,0,11.1,19.08,latTex,{emissive:day?0:0xffb703,ei:day?0:0.35});
  for(let x=-25;x<=25;x+=2.5)_box(g,0.3,12.4,0.7,x,11.1,19.35,grey);
  // Canh ben cua so thuong.
  const winTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=day?'#f4f1e8':'#cfc7b2';x.fillRect(0,0,w,h);
    for(let r=0;r<3;r++)for(let i=0;i<4;i++){
      x.fillStyle=day?'#5d7a8c':((i+r)%2?'#ffd166':'#3a4a5c');
      x.fillRect(18+i*62,20+r*80,34,56);}},1,1);
  for(const sx of[-1,1]){
    _plane(g,18,12.4,sx*36,11.1,19.08,winTex,{emissive:day?0:0xffb703,ei:day?0:0.5,emissiveMap:day?null:winTex});
    _plane(g,34,12.4,sx*46.08,11.1,0,winTex,{ry:sx*Math.PI/2,emissive:day?0:0xffb703,ei:day?0:0.4});
  }
  for(const y of[4.8,8.9,13,17.4])_box(g,93,0.5,0.8,0,y,19.3,grey);
  // Ban cong giua nho ra.
  _box(g,16,0.7,4,0,10.2,21,grey);
  _box(g,16,1,0.3,0,11,22.9,dark);
  _plane(g,12,5.5,0,7.4,19.35,_canvasTex(256,128,(x,w,h)=>{
    x.fillStyle='#2e2a24';x.fillRect(0,0,w,h);x.fillStyle=day?'#cfe8f5':'#ffd166';
    for(let i=0;i<4;i++)x.fillRect(18+i*60,16,40,h-32);}),
    {emissive:day?0:0xffb703,ei:day?0:0.55});
  for(let i=0;i<4;i++)_box(g,20-i*2,0.45,3-i*0.4,0,0.25+i*0.45,24-i*0.7,grey);
  // Mai bang, khoi giua tren mai, co.
  _box(g,96,0.9,42,0,18.05,0,grey);
  _box(g,34,3.6,22,0,20.3,-2,white);
  _plane(g,30,3,0,20.3,9.08,latTex);
  _box(g,38,0.7,26,0,22.45,-2,grey);
  _cyl(g,0.14,10,0,27.5,4,'#e2e8f0',{seg:10});
  const flagTex=_canvasTex(256,170,(x,w,h)=>{x.fillStyle='#da251d';x.fillRect(0,0,w,h);
    x.fillStyle='#ffff00';x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?17:42;
      const px=w/2+Math.cos(a)*r,py=h/2+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();});
  const flag=_plane(g,6.4,4.2,3.3,30.6,4,flagTex,{emissive:day?0:0xda251d,ei:day?0:0.35});
  flag.rotation.y=0.28;
  for(const sx of[-1,1])for(let i=0;i<4;i++){
    const fx=sx*(58+i*16);
    _cyl(g,0.1,9,fx,4.5,42,'#cbd5e1',{seg:8});
    const f=_plane(g,3.4,2.2,fx+1.8,8,42,flagTex);f.rotation.y=0.3;
  }
}

function _gable(g,w,h,d,x,y,z,col,opts={}){
  // Mai hai doc: tiet dien tam giac keo dai theo truc z, dinh mai o y+h/2.
  const hw=w/2,hd=d/2,hh=h/2;
  const v=[[-hw,-hh,hd],[hw,-hh,hd],[0,hh,hd],[-hw,-hh,-hd],[hw,-hh,-hd],[0,hh,-hd]];
  const idx=[0,1,2, 5,4,3, 0,2,5, 0,5,3, 2,1,4, 2,4,5, 1,0,3, 1,3,4];
  const pos=[];for(const i of idx)pos.push(...v[i]);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,opts.mat||_mat(col,{double:true,...opts}));
  m.position.set(x,y,z);if(opts.ry)m.rotation.y=opts.ry;
  m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _cone(g,r,h,x,y,z,col,opts={}){
  const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,opts.seg||20),opts.mat||_mat(col,opts));
  m.position.set(x,y,z);if(opts.ry)m.rotation.y=opts.ry;if(opts.rz)m.rotation.z=opts.rz;if(opts.rx)m.rotation.x=opts.rx;
  m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _sph(g,r,x,y,z,col,opts={}){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,opts.seg||18,14),opts.mat||_mat(col,opts));
  m.position.set(x,y,z);if(opts.sy)m.scale.y=opts.sy;if(opts.sx)m.scale.x=opts.sx;if(opts.sz)m.scale.z=opts.sz;
  m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _tube(g,pts,r,col,opts={}){
  const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
  const m=new THREE.Mesh(new THREE.TubeGeometry(curve,opts.seg||64,r,10),opts.mat||_mat(col,opts));
  m.castShadow=!opts.noShadow;m.receiveShadow=true;g.add(m);return m;
}
function _beam(g,a,b,r,col,opts={}){
  const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b);
  const len=va.distanceTo(vb);
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,8),opts.mat||_mat(col,opts));
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vb.sub(va).normalize());
  m.castShadow=!opts.noShadow;g.add(m);return m;
}
function _archTex(bg,arch,cols,rows=1,lit=false){
  return _canvasTex(512,256,(x,w,h)=>{
    x.fillStyle=bg;x.fillRect(0,0,w,h);
    const cw=w/cols;
    for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){
      const ax=i*cw+cw*0.22,aw=cw*0.56,ay=28+r*(h/rows),ah=h/rows-44;
      x.fillStyle=lit&&((i+r)%2===0)?'#ffd166':arch;
      x.beginPath();x.moveTo(ax,ay+ah);x.lineTo(ax,ay+aw/2);
      x.arc(ax+aw/2,ay+aw/2,aw/2,Math.PI,0);x.lineTo(ax+aw,ay+ah);x.closePath();x.fill();
      x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=4;x.stroke();
    }
  });
}
function buildBenThanh(){
  const g=new THREE.Group();g.rotation.y=0.5;sceneRef.add(g);
  const wall=day?'#f2d492':'#c9a45c', wall2=day?'#e8c476':'#b18a45',
        roof=day?'#c0392b':'#8e2f24', trim=day?'#fff3d6':'#e8d9ae', dark='#3a2a1a';
  _box(g,190,0.4,150,0,0.2,40,day?'#e9dfc8':'#3a3350',{noShadow:true});
  _box(g,190,0.5,26,0,0.25,78,day?'#9aa3ad':'#2e3444',{noShadow:true});
  for(const x of[-72,-48,48,72])_lamp(g,x,62,7);
  // Than cho 96 m mat tien, sau 80 m rut gon de khung hinh, tuong vang nhat cua vom.
  const frontTex=_archTex(wall,dark,9,1,!day);
  _box(g,96,10,80,0,5,-10,wall2);
  _plane(g,96,10,0,5,30.08,frontTex,{emissive:day?0:0xffb703,ei:day?0:0.28});
  for(const sx of[-1,1])_plane(g,80,10,sx*48.08,5,-10,_archTex(wall,dark,8,1,!day),
    {ry:sx*Math.PI/2,emissive:day?0:0xffb703,ei:day?0:0.22});
  _box(g,98,1,82,0,10.4,-10,trim);
  // Mai ngoi do hai doc chay sau, khoi giua cao hon.
  _gable(g,34,7,82,-30,14.4,-10,roof);
  _gable(g,34,7,82,30,14.4,-10,roof);
  _box(g,30,4,82,0,12.8,-10,wall);
  _gable(g,32,8,84,0,18.8,-10,roof);
  _box(g,2,1.2,84,0,23.2,-10,trim);
  // Thap dong ho vuong o cua Nam giua mat tien.
  _box(g,17,24,17,0,12,34,wall);
  _box(g,19,1.4,19,0,24.6,34,trim);
  const clockTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=wall;x.fillRect(0,0,w,h);
    x.fillStyle='#fffdf2';x.beginPath();x.arc(128,128,104,0,7);x.fill();
    x.strokeStyle='#7a4a21';x.lineWidth=10;x.stroke();
    x.strokeStyle='#222';x.lineWidth=7;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;
      x.beginPath();x.moveTo(128+Math.sin(a)*84,128-Math.cos(a)*84);
      x.lineTo(128+Math.sin(a)*98,128-Math.cos(a)*98);x.stroke();}
    x.lineWidth=11;x.beginPath();x.moveTo(128,128);x.lineTo(128+52,128-40);x.stroke();
    x.lineWidth=8;x.beginPath();x.moveTo(128,128);x.lineTo(128-18,128-82);x.stroke();
  });
  for(const[px,pz,ry]of[[0,42.58,0],[8.58,34,Math.PI/2],[-8.58,34,-Math.PI/2]])
    _plane(g,11,11,px,19.5,pz,clockTex,{ry,emissive:day?0:0xffd166,ei:day?0:0.55});
  _plane(g,15,3,0,12.6,42.58,_canvasTex(512,96,(x,w,h)=>{
    x.fillStyle='#8e2f24';x.fillRect(0,0,w,h);x.fillStyle='#ffe9a8';
    x.textAlign='center';x.font='bold 54px Georgia,serif';x.fillText('CHỢ BẾN THÀNH',w/2,66);}),
    {emissive:day?0:0xffb703,ei:day?0:0.5});
  // Cong vom lon duoi thap, tranh gom hai ben.
  _plane(g,10,9,0,4.5,42.58,_archTex(wall,day?'#241708':'#ffd166',1));
  for(const sx of[-1,1]){
    _plane(g,5.5,5.5,sx*13.5,7,30.12,_canvasTex(128,128,(x,w,h)=>{
      x.fillStyle='#1d6f8e';x.fillRect(0,0,w,h);x.fillStyle='#f4d35e';
      x.beginPath();x.arc(64,52,26,0,7);x.fill();
      x.fillStyle='#ee964b';x.fillRect(18,88,92,22);}));
  }
  _box(g,13,5,13,0,27.7,34,wall2);
  _plane(g,9,4.4,0,27.7,40.58,_archTex(wall2,dark,3));
  _cone(g,10.5,8,0,34.2,34,roof,{seg:4,ry:Math.PI/4});
  _cyl(g,0.18,5,0,40.4,34,trim,{seg:8});
  _sph(g,0.7,0,42.6,34,'#ffd166',{emissive:0xffb703,ei:day?0.3:1.6});
}
function buildNotreDame(){
  const g=new THREE.Group();g.rotation.y=0.42;sceneRef.add(g);
  const brick=day?'#b5502f':'#8a3a24', brick2=day?'#a04426':'#74301d',
        stone=day?'#e8ddc8':'#b8ab90', roof=day?'#7d8a96':'#4c5866', dark='#2a140c';
  _box(g,150,0.4,190,0,0.2,20,day?'#d9e6c8':'#2c3a4a',{noShadow:true});
  _box(g,44,0.5,80,0,0.25,86,day?'#e9dfc8':'#453d58',{noShadow:true});
  for(const x of[-26,26])for(const z of[58,84,110])_lamp(g,x,z,7);
  const brickTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=brick;x.fillRect(0,0,w,h);x.strokeStyle='rgba(255,220,190,.28)';x.lineWidth=2;
    for(let r=0;r<16;r++){x.beginPath();x.moveTo(0,r*16);x.lineTo(w,r*16);x.stroke();
      for(let i=0;i<6;i++){const ox=(r%2)*22+i*44;
        x.beginPath();x.moveTo(ox,r*16);x.lineTo(ox,r*16+16);x.stroke();}}
  },3,3);
  const brickMat=_mat('#ffffff',{map:brickTex,rough:0.9});
  // Than nha tho dai 93 m, ngang 35 m, vom mai 21 m.
  _box(g,35,15,78,0,7.5,-24,brick,{mat:brickMat});
  _gable(g,37,7,80,0,18.5,-24,roof);
  _box(g,1.6,1,80,0,22.4,-24,stone);
  const glassTex=_archTex(brick,day?'#33566e':'#ffb703',7,1,!day);
  for(const sx of[-1,1]){
    _plane(g,74,13,sx*17.58,7,-24,glassTex,{ry:sx*Math.PI/2,emissive:day?0:0xffb703,ei:day?0:0.5});
    for(let i=0;i<6;i++)_box(g,2.2,15,2.2,sx*18,7.5,8-i*13,brick2);
  }
  // Mat tien: hai thap chuong vuong 36,6 m + chop nhon toi 57,6 m.
  for(const sx of[-1,1]){
    _box(g,12,36.6,12,sx*11.5,18.3,17,brick,{mat:brickMat});
    _box(g,13.4,1.4,13.4,sx*11.5,37.2,17,stone);
    for(const y of[12,22,32])_box(g,12.7,0.9,12.7,sx*11.5,y,17,stone);
    _plane(g,8,13,sx*11.5,29,23.08,_archTex(brick,day?'#1c0d06':'#ffd166',2),
      {emissive:day?0:0xffb703,ei:day?0:0.6});
    _plane(g,6,10,sx*11.5,16,23.08,_archTex(brick,dark,1));
    _cone(g,8.6,20,sx*11.5,47.8,17,roof,{seg:4,ry:Math.PI/4});
    _box(g,0.5,4.6,0.5,sx*11.5,59.6,17,stone);
    _box(g,2.6,0.5,0.5,sx*11.5,60.4,17,stone);
    for(const cx of[-1,1])for(const cz of[-1,1])
      _cone(g,1.1,5,sx*11.5+cx*6,40,17+cz*6,roof,{seg:4,ry:Math.PI/4});
  }
  // Khoi giua mat tien, cua so hoa hong, ba cong vom.
  _box(g,12,27,10,0,13.5,16,brick,{mat:brickMat});
  _gable(g,13,7,11,0,30.5,16,roof);
  const roseTex=_canvasTex(256,256,(x)=>{
    x.fillStyle=brick;x.fillRect(0,0,256,256);
    x.fillStyle=day?'#2c5f7c':'#ffd166';x.beginPath();x.arc(128,128,86,0,7);x.fill();
    x.strokeStyle='#e8ddc8';x.lineWidth=9;x.stroke();
    for(let i=0;i<12;i++){const a=i*Math.PI/6;
      x.beginPath();x.moveTo(128,128);x.lineTo(128+Math.cos(a)*84,128+Math.sin(a)*84);x.stroke();}
    x.fillStyle='#c0392b';x.beginPath();x.arc(128,128,30,0,7);x.fill();
  });
  _plane(g,9.5,9.5,0,21.5,21.08,roseTex,{emissive:day?0:0xffb703,ei:day?0:0.65});
  _plane(g,10,12,0,6,21.08,_archTex(brick,day?'#1c0d06':'#ffd166',1));
  for(const sx of[-1,1])_plane(g,7,10,sx*11.5,5,23.08,_archTex(brick,day?'#1c0d06':'#ffd166',1));
  for(let i=0;i<3;i++)_box(g,40-i*3,0.5,3,0,0.25+i*0.5,25.5-i*0.8,stone);
  // Tuong Duc Me Hoa Binh trang truoc san.
  _box(g,5,3.4,5,0,1.7,52,stone);
  _cone(g,1.7,5.4,0,6.1,52,'#f8f5ec',{seg:16});
  _sph(g,0.75,0,9.3,52,'#f8f5ec');
  _beam(g,[0,8.2,52],[-2.2,6.4,52.6],0.32,'#f8f5ec');
  _beam(g,[0,8.2,52],[2.2,6.4,52.6],0.32,'#f8f5ec');
}
function buildDragonBridge(){
  const g=new THREE.Group();g.rotation.y=-0.88;sceneRef.add(g);
  const gold=day?'#f7b500':'#ffb703', gold2=day?'#d98e00':'#f59e0b',
        gold3=day?'#ffcf3f':'#ffd166', deck=day?'#59636e':'#333c47',
        water=day?'#0e93b8':'#075e82', bank=day?'#2fa84f':'#0b7a5c',
        concrete=day?'#b7c0c8':'#667482';
  const goldOpts={emissive:day?0x9a6200:0xff9500,ei:day?0.16:0.72,metal:0.38,rough:0.38};
  _box(g,1750,0.5,950,0,0.05,0,water,{noShadow:true,emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.34,rough:0.82});
  _box(g,260,4,430,-463,0.4,0,bank,{noShadow:true});
  _box(g,260,4,430,463,0.4,0,bank,{noShadow:true});
  _box(g,260,1.2,44,-463,2.8,0,deck,{noShadow:true});
  _box(g,260,1.2,44,463,2.8,0,deck,{noShadow:true});

  // Mat cau 6 lan: 3 lan moi chieu, dai phan cach giua chua than rong, le di bo hai ben.
  _box(g,666,3.2,37.5,0,8.6,0,deck);
  _box(g,666,1.1,39.5,0,6.7,0,day?'#46505a':'#28313b');
  const laneTex=_canvasTex(1024,192,(x,w,h)=>{
    x.fillStyle=day?'#46515c':'#2c3540';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#cbd5e1':'#7d8a99';x.fillRect(0,0,w,15);x.fillRect(0,h-15,w,15);
    x.fillStyle=day?'#f8fafc':'#dbeafe';
    for(const yy of[43,71,121,149])for(let i=0;i<28;i++)x.fillRect(i*38,yy,23,4);
    x.fillStyle='#facc15';x.fillRect(0,91,w,4);x.fillRect(0,99,w,4);
    x.fillStyle=day?'#94a3b8':'#526174';x.fillRect(0,87,w,18);
  },9,1);
  _plane(g,666,37.5,0,10.28,0,laneTex).rotation.x=-Math.PI/2;
  _box(g,666,1.5,5.2,0,10.8,0,day?'#8a94a0':'#4c5866');
  for(const sz of[-1,1]){
    _beam(g,[-333,13.2,sz*18.4],[333,13.2,sz*18.4],0.28,day?'#e2e8f0':'#a5d8ff',
      {emissive:day?0:0x38bdf8,ei:day?0:0.9,noShadow:true});
    _beam(g,[-333,11.7,sz*18.4],[333,11.7,sz*18.4],0.16,day?'#cbd5e1':'#7dd3fc',{noShadow:true});
    for(let x=-328;x<=328;x+=16)_cyl(g,0.16,2.8,x,11.9,sz*18.4,day?'#cbd5e1':'#93c5fd',{seg:6,noShadow:true});
    for(let x=-312;x<=312;x+=52)_lamp(g,x,sz*16.9,7.5);
  }
  // Tru cau trong song tai cac nhịp chính.
  for(const px of[-200,0,200]){
    _box(g,15,3,42,px,5.2,0,concrete);
    for(const sz of[-1,1]){
      const pier=_cyl(g,5.2,13,px,-0.5,sz*9.5,concrete,{seg:18});
      pier.scale.z=1.35;
    }
    _box(g,20,1.6,34,px,-6.4,0,day?'#8fa0ad':'#4c5a68');
  }

  // Than rong la vom mot suon giua, uon len xuong qua cac nhịp.
  const spinePts=[[-313,16,0],[-272,10,0],[-231,21,0],[-184,10,0],[-129,27,0],[-68,12,0],
    [0,32,0],[68,12,0],[129,28,0],[184,11,0],[231,24,0],[265,20,0],[289,28,0]];
  const curve=new THREE.CatmullRomCurve3(spinePts.map(p=>new THREE.Vector3(...p)));
  const samples=[];for(let i=0;i<=110;i++)samples.push(curve.getPoint(i/110));
  const scaleTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=day?'#f7b500':'#f59e0b';x.fillRect(0,0,w,h);
    for(let r=0;r<8;r++)for(let i=-1;i<8;i++){
      const cx=i*36+(r%2)*18,cy=r*32;
      x.fillStyle=(i+r)%2?(day?'#ffcf3f':'#fbbf24'):(day?'#e69c00':'#d97706');
      x.beginPath();x.arc(cx,cy,25,0,Math.PI);x.closePath();x.fill();
      x.strokeStyle='rgba(120,65,0,.55)';x.lineWidth=3;x.stroke();
    }
  },26,2);
  const bodyMat=new THREE.MeshStandardMaterial({map:scaleTex,roughness:0.42,metalness:0.32,
    emissive:day?0x8a5a00:0xff9500,emissiveIntensity:day?0.13:0.55});
  const body=new THREE.Mesh(new THREE.TubeGeometry(curve,180,3.65,14),bodyMat);
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  // Nam ong thep cua vom that, lo ra quanh loi than co vay.
  for(const[oz,oy]of[[0,3.1],[-3.15,1.15],[3.15,1.15],[-2.1,-2.35],[2.1,-2.35]]){
    const pts=samples.filter((_,i)=>i%2===0).map(p=>[p.x,p.y+oy,p.z+oz]);
    _tube(g,pts,1.18,gold3,{seg:150,...goldOpts});
  }
  // Tam vay va vay lung doc song lung.
  for(let i=3;i<samples.length-3;i+=2){
    const p=samples[i],q=samples[i+1],slope=Math.atan2(q.y-p.y,q.x-p.x);
    for(const sz of[-1,1]){
      const plate=_sph(g,2.35,p.x,p.y+((i/2)%2?0.8:-0.7),sz*3.55,(i/2)%2?gold3:gold2,
        {sx:1.35,sy:0.72,sz:0.24,...goldOpts});
      plate.rotation.z=slope;
    }
    if(i%4===1){
      const fin=_cone(g,2.2,5.6,p.x,p.y+5.1,0,gold2,{seg:12,...goldOpts});
      fin.scale.z=0.18;fin.rotation.z=-0.38+slope*0.45;
    }
    if(!day&&i%6===1)_sph(g,0.62,p.x,p.y+8.6,0,['#00f5d4','#f15bb5','#fee440','#00bbf9'][(i/6|0)%4],
      {emissive:0xffffff,ei:1.7,noShadow:true});
  }
  // Day treo thang dung hai ben tu vom xuong me mat cau.
  for(let i=4;i<samples.length-5;i+=4){
    const p=samples[i];if(p.y<17)continue;
    for(const sz of[-1,1]){
      _beam(g,[p.x,p.y-1.5,sz*2.6],[p.x,10.6,sz*16.2],0.17,day?'#eef4f8':'#a5e3ff',
        {emissive:day?0:0x38bdf8,ei:day?0:1.15,noShadow:true});
      _sph(g,0.55,p.x,10.8,sz*16.2,gold2,{noShadow:true});
    }
  }

  // Dau rong thoi Ly: mat trai tim, bo doi dai, mieng ha, khong sung.
  const head=new THREE.Group();head.position.set(292,30,0);head.rotation.z=0.16;g.add(head);
  _sph(head,7.4,-2,0,0,gold,{sx:1.45,sy:0.92,sz:0.82,...goldOpts});
  _sph(head,5.8,7.5,1.4,0,gold3,{sx:1.55,sy:0.72,sz:0.78,...goldOpts});
  _sph(head,3.5,15.5,2.4,0,gold,{sx:1.25,sy:0.62,sz:0.82,...goldOpts});
  _box(head,15,2.4,7.6,10.5,-0.6,0,gold2,goldOpts);
  const jaw=_box(head,16,2.5,6.8,9.5,-5.2,0,gold2,goldOpts);jaw.rotation.z=-0.34;
  const mouth=_box(head,14.5,2.2,5.6,11,-2.7,0,'#8f1020',{emissive:day?0x5f0712:0xdc2626,ei:day?0.25:0.9});
  mouth.rotation.z=-0.13;
  const tongue=_box(head,10,0.9,3.6,12,-4.1,0,'#e11d48',{emissive:0xbe123c,ei:day?0.15:0.7});
  tongue.rotation.z=-0.28;
  for(let i=0;i<7;i++)for(const sz of[-1,1]){
    _cone(head,0.62,2.7,5+i*2.25,-2.1,sz*2.75,'#fffdf2',{rx:Math.PI});
    const lower=_cone(head,0.5,2.1,6+i*2.1,-4.7-i*0.18,sz*2.45,'#fffdf2',{});
    lower.rotation.z=-0.2;
  }
  for(const sz of[-1,1]){
    _sph(head,2.15,2.8,4.3,sz*4.9,'#fffdf2',{sx:1,sy:1.08,sz:0.62});
    _sph(head,1.05,3.8,4.55,sz*6.05,'#b91c1c',{emissive:0xdc2626,ei:day?0.35:1.5,sx:0.9,sy:1.05,sz:0.5});
    _sph(head,0.42,4.35,5.05,sz*6.55,'#ffffff',{emissive:0xffffff,ei:1.2,noShadow:true});
    _tube(head,[[-1,6.3,sz*4.7],[3.5,7.4,sz*5.2],[7.5,6.2,sz*4.6]],0.72,gold2,{seg:24,...goldOpts});
    _sph(head,0.85,17.8,4.1,sz*2.25,gold2,goldOpts);
    _sph(head,0.42,18.7,4.35,sz*2.25,'#7c2d12');
    _tube(head,[[16.5,1.2,sz*3.4],[23,3.2,sz*6.4],[29,1.4,sz*9.2]],0.34,gold3,{seg:32,...goldOpts});
    _tube(head,[[15,-1.4,sz*3.5],[21,-3.4,sz*6.8],[27,-4.6,sz*9.4]],0.28,gold2,{seg:32,...goldOpts});
    const ear=_cone(head,2.8,8.5,-7.5,3.8,sz*4.7,gold2,{seg:12,...goldOpts});
    ear.scale.z=0.28;ear.rotation.z=0.95;ear.rotation.x=sz*0.35;
  }
  for(let i=0;i<7;i++){
    const crest=_cone(head,2.5-i*0.13,8.5-i*0.55,-4-i*2.7,6.2-i*0.42,0,i%2?gold2:gold3,{seg:12,...goldOpts});
    crest.scale.z=0.2;crest.rotation.z=0.52;
  }
  if(!day){
    const headLight=new THREE.PointLight(0xffc46b,900,150,1.8);
    headLight.position.set(332,42,0);g.add(headLight);
  }

  // Duoi hoa sen o dau tay: bup sen vang dang no.
  const tail=new THREE.Group();tail.position.set(-319,18,0);tail.rotation.z=-0.18;g.add(tail);
  _sph(tail,5.2,0,2,0,gold2,{sx:0.9,sy:1.25,sz:0.9,...goldOpts});
  _cone(tail,4.4,13,0,10,0,gold3,{seg:18,...goldOpts});
  for(let ring=0;ring<2;ring++)for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2+ring*0.35,r=ring?7.2:5.2;
    const petal=_sph(tail,3.4,Math.cos(a)*r,4.5+ring*1.2,Math.sin(a)*r,ring?gold:gold3,
      {sx:0.62,sy:1.75,sz:0.28,...goldOpts});
    petal.rotation.y=-a;petal.rotation.z=Math.cos(a)*(ring?0.72:0.42);
    petal.rotation.x=-Math.sin(a)*(ring?0.72:0.42);
  }
  _cyl(tail,5.8,3.2,0,-3.6,0,gold2,{seg:24,...goldOpts});
}
function buildOnePillar(){
  const g=new THREE.Group();g.rotation.y=0.45;g.scale.setScalar(0.5);sceneRef.add(g);
  const wood=day?'#8a4b2a':'#6e3a20', wood2=day?'#6e3a20':'#532a16',
        tile=day?'#b5502f':'#8a3a24', stone=day?'#9aa3ad':'#6d7682',
        water=day?'#2a9d8f':'#0b6e7a', grass=day?'#35c759':'#0da678';
  _box(g,90,0.4,90,0,-0.7,10,grass,{noShadow:true});
  // Ao Linh Chieu vuong, lan can gach men xanh, la sen va hoa sen.
  _box(g,46,1,46,0,0,0,day?'#1e7a5a':'#0b5c46',{noShadow:true});
  _box(g,42,0.5,42,0,0.35,0,water,{noShadow:true,emissive:day?0x0077b6:0x00b4d8,ei:day?0.15:0.5,rough:0.3});
  for(const[px,pz,w,d]of[[0,23,47,1.4],[0,-23,47,1.4],[23,0,1.4,47],[-23,0,1.4,47]])
    _box(g,w,1.7,d,px,0.85,pz,day?'#2a9d8f':'#177e70');
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<70;i++){
    const x=(rnd()-0.5)*38,z=(rnd()-0.5)*38;
    if(Math.abs(x)<5&&z>0)continue;
    _cyl(g,0.9+rnd()*1.1,0.16,x,0.68,z,day?'#2fbf71':'#12a150',{seg:14,noShadow:true});
    if(i%9===0)_cone(g,0.55,1.1,x,1.35,z,'#ff8fab',{seg:10,emissive:day?0:0xff5d8f,ei:day?0:0.8});
  }
  // Cot da duy nhat: ti le that qua scale 0.5 cua group.
  _cyl(g,1.25,8.4,0,4.2,0,stone,{seg:24});
  _cyl(g,1.7,1.2,0,0.8,0,stone,{seg:24});
  _cyl(g,2.6,1.4,0,8.9,0,stone,{seg:8});
  // Gia do la sen: thanh go cheo toa ra do dai Lien Hoa.
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
    _beam(g,[Math.cos(a)*1.2,7.6,Math.sin(a)*1.2],[Math.cos(a)*4.6,10.6,Math.sin(a)*4.6],0.42,wood2);
  }
  _box(g,9.6,0.9,9.6,0,10.9,0,wood2);
  // Dai Lien Hoa, vach go, cua tho sang am.
  _box(g,7.6,5.6,7.6,0,14.1,0,wood);
  _plane(g,4.6,4.4,0,13.9,3.86,_canvasTex(128,128,(x,w,h)=>{
    x.fillStyle=day?'#3a2412':'#ffd166';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#c98a3d':'#fff3d6';
    x.beginPath();x.arc(64,46,17,0,7);x.fill();
    x.beginPath();x.moveTo(34,118);x.quadraticCurveTo(64,58,94,118);x.closePath();x.fill();
  }),{emissive:day?0:0xffb703,ei:day?0:0.9});
  for(const sx of[-1,1])_plane(g,4,3.6,sx*3.86,14.1,0,_archTex(wood,day?'#2a1808':'#ffd166',2),
    {ry:sx*Math.PI/2,emissive:day?0:0xffb703,ei:day?0:0.6});
  for(const px of[-3.8,3.8])for(const pz of[-3.8,3.8])_box(g,0.8,6.2,0.8,px,14.1,pz,wood2);
  _box(g,9.4,0.8,9.4,0,17.2,0,wood2);
  // Mai ngoi bon goc uon cong, hai tang, luong long chau nguyet.
  _cone(g,8.6,3.6,0,19.4,0,tile,{seg:4,ry:Math.PI/4});
  for(const px of[-1,1])for(const pz of[-1,1]){
    const tip=_cone(g,0.6,2.2,px*5.7,18.6,pz*5.7,tile,{seg:8});
    tip.rotation.z=-px*0.45;tip.rotation.x=pz*0.45;
  }
  _box(g,4.6,1.8,4.6,0,21.6,0,wood);
  _cone(g,4.4,2.6,0,23.7,0,tile,{seg:4,ry:Math.PI/4});
  for(const sx of[-1,1]){
    _tube(g,[[sx*2.6,24.6,0],[sx*1.7,26.2,0],[sx*0.7,26.6,0]],0.34,'#f4b41a',
      {seg:20,emissive:day?0xcc7700:0xffb703,ei:day?0.25:1.1});
    _sph(g,0.55,sx*0.65,26.7,0,'#f4b41a',{emissive:0xffb703,ei:day?0.3:1.2});
  }
  _sph(g,0.95,0,26.9,0,'#ffe9a8',{emissive:0xffd166,ei:day?0.35:1.8});
  // Cau thang len dai phia truoc.
  for(let i=0;i<9;i++)_box(g,3.4,0.42,1.5,0,1+i*1.12,19.5-i*1.75,stone);
  for(const sx of[-1,1])_beam(g,[sx*1.9,1.8,20.5],[sx*1.9,11.6,4.6],0.22,wood2);
  for(const x of[-17,17])for(const z of[-17,17])_lamp(g,x,z,5.5);
}

// Bon dia danh: mat tien cuc bo huong +z, kich thuoc met that, xoay theo huong that.

function buildThapRua(){
  // Mat co cua tron huong dong nen xoay +z ve dong.
  const g=new THREE.Group();g.rotation.y=Math.PI/2;sceneRef.add(g);
  const wall=day?'#e8d9a8':'#cbb37e', wall2=day?'#d9c48c':'#b39b62',
        trim=day?'#f7efce':'#e6d3a1', roof=day?'#8a5a34':'#6e4526',
        moss=day?'#4d9e57':'#1e7a5a', dark=day?'#2e2118':'#ffd166';
  // Go dao nho giua ho: chi them dao, khong phu mat nuoc cua ban do.
  const isle=_cyl(g,1,1.1,0,-0.55,0,day?'#3da35d':'#147a5e',{seg:36,noShadow:true});
  isle.scale.set(12,1,9);
  const rim=_cyl(g,1,0.55,0,-0.95,0,day?'#8d8574':'#5d6570',{seg:36,noShadow:true});
  rim.scale.set(12.7,1,9.7);
  for(const[tx,tz,s]of[[-8.5,3.5,1],[8.8,-3,0.85],[-7,-4.5,0.75],[7.5,4.6,0.7]]){
    _cyl(g,0.16*s,2.6*s,tx,1.3*s,tz,'#5d4030',{seg:8});
    _sph(g,1.7*s,tx,3.4*s,tz,moss,{sy:0.82});
    _sph(g,1.25*s,tx+0.9*s,2.9*s,tz+0.5*s,day?'#63c96f':'#22a06b',{sy:0.8});
  }
  // Cua cuon nhon la dau hieu nhan dien chinh o hai tang duoi.
  const gothic=(cols)=>_canvasTex(512,256,(x,w,h)=>{
    x.fillStyle=wall;x.fillRect(0,0,w,h);
    x.fillStyle='rgba(90,140,70,.20)';
    for(let i=0;i<26;i++)x.fillRect((i*83)%w,(i*47)%h,34,16);
    x.strokeStyle='rgba(120,90,50,.35)';x.lineWidth=2;
    for(let r=0;r<8;r++){x.beginPath();x.moveTo(0,r*32);x.lineTo(w,r*32);x.stroke();}
    const cw=w/cols;
    for(let i=0;i<cols;i++){
      const cx=i*cw+cw/2,aw=cw*0.46,top=34,bot=h-14;
      x.fillStyle=trim;x.beginPath();
      x.moveTo(cx-aw/2-7,bot);x.lineTo(cx-aw/2-7,top+aw*0.55);
      x.quadraticCurveTo(cx-aw/2-7,top+8,cx,top-12);
      x.quadraticCurveTo(cx+aw/2+7,top+8,cx+aw/2+7,top+aw*0.55);
      x.lineTo(cx+aw/2+7,bot);x.closePath();x.fill();
      x.fillStyle=dark;x.beginPath();
      x.moveTo(cx-aw/2,bot);x.lineTo(cx-aw/2,top+aw*0.55);
      x.quadraticCurveTo(cx-aw/2,top+14,cx,top);
      x.quadraticCurveTo(cx+aw/2,top+14,cx+aw/2,top+aw*0.55);
      x.lineTo(cx+aw/2,bot);x.closePath();x.fill();
    }
  });
  const glow={emissive:day?0:0xffb703,ei:day?0:0.55};
  const rail=(w,d,y)=>{
    for(const sz of[-1,1])_box(g,w,0.09,0.09,0,y,sz*d/2,trim);
    for(const sx of[-1,1])_box(g,0.09,0.09,d,sx*w/2,y,0,trim);
    const n=Math.max(4,Math.round(w/0.55));
    for(let i=0;i<=n;i++){const px=-w/2+i*w/n;
      for(const sz of[-1,1])_box(g,0.09,0.5,0.09,px,y-0.28,sz*d/2,trim);}
  };
  // Tang 1: 6,28 x 4,54 m tren mong 0,8 m; mat dong/tay 3 cua, mat bac/nam 2 cua.
  _box(g,6.7,0.8,5,0,0.4,0,day?'#9a8f78':'#6d7682');
  _box(g,6.28,2.5,4.54,0,2.05,0,wall2);
  for(const sz of[-1,1])_plane(g,6.28,2.5,0,2.05,sz*2.29,gothic(3),
    {ry:sz>0?0:Math.PI,...glow});
  for(const sx of[-1,1])_plane(g,4.54,2.5,sx*3.16,2.05,0,gothic(2),
    {ry:sx*Math.PI/2,...glow});
  _box(g,6.9,0.28,5.16,0,3.44,0,trim);rail(6.8,5.06,4.05);
  // Tang 2: 4,8 x 3,64 m, lap lai nhip cua nho hon.
  _box(g,4.8,2.05,3.64,0,4.6,0,wall2);
  for(const sz of[-1,1])_plane(g,4.8,2.05,0,4.6,sz*1.84,gothic(3),
    {ry:sz>0?0:Math.PI,...glow});
  for(const sx of[-1,1])_plane(g,3.64,2.05,sx*2.42,4.6,0,gothic(2),
    {ry:sx*Math.PI/2,...glow});
  _box(g,5.4,0.26,4.24,0,5.76,0,trim);rail(5.3,4.14,6.35);
  // Tang 3: 2,97 x 1,9 m, mot cua tron o mat dong.
  _box(g,2.97,1.45,1.9,0,6.61,0,wall);
  _plane(g,2.97,1.45,0,6.61,0.97,_canvasTex(384,192,(x,w,h)=>{
    x.fillStyle=wall;x.fillRect(0,0,w,h);
    x.fillStyle='#7a4a21';x.textAlign='center';
    x.font='bold 34px Georgia,serif';x.fillText('QUY SƠN THÁP',w/2,44);
    x.fillStyle=dark;x.beginPath();x.arc(w/2,122,42,0,7);x.fill();
    x.strokeStyle=trim;x.lineWidth=9;x.stroke();
    x.strokeStyle='rgba(122,74,33,.8)';x.lineWidth=5;
    x.beginPath();x.moveTo(w/2-42,122);x.lineTo(w/2+42,122);
    x.moveTo(w/2,80);x.lineTo(w/2,164);x.stroke();
  }),glow);
  for(const sx of[-1,1])_plane(g,1.9,1.45,sx*1.5,6.61,0,gothic(1),
    {ry:sx*Math.PI/2,...glow});
  // Vong lau dinh 2 x 2 m, mai cong bon goc, ngoi sao tren cung de nhan dien tu xa.
  _box(g,2.5,0.22,2.5,0,7.45,0,trim);
  for(const px of[-0.88,0.88])for(const pz of[-0.88,0.88])
    _box(g,0.24,0.95,0.24,px,8.03,pz,wall2);
  _box(g,1.7,0.85,1.7,0,8.0,0,day?'#6e4a2a':'#8a5a34');
  _plane(g,1.5,0.7,0,8.0,0.87,_archTex(day?'#6e4a2a':'#8a5a34',dark,1),glow);
  const cap=_cone(g,2.05,0.85,0,8.9,0,roof,{seg:4,ry:Math.PI/4});
  cap.scale.z=0.92;
  for(const px of[-1,1])for(const pz of[-1,1]){
    const tip=_cone(g,0.17,0.75,px*1.38,8.72,pz*1.38,roof,{seg:8});
    tip.rotation.z=-px*0.5;tip.rotation.x=pz*0.5;
  }
  _cyl(g,0.05,0.55,0,9.55,0,trim,{seg:8});
  const starTex=_canvasTex(128,128,(x)=>{
    x.clearRect(0,0,128,128);x.fillStyle=day?'#e8b93b':'#ffd166';
    x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?24:56;
      const px=64+Math.cos(a)*r,py=64+Math.sin(a)*r;
      i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();
  });
  for(const ry of[0,Math.PI/2]){
    const st=_plane(g,0.85,0.85,0,9.95,0,starTex,
      {ry,emissive:day?0xcc8800:0xffb703,ei:day?0.25:1.5});
    st.material.transparent=true;
  }
  if(!day)for(const[lx,lz]of[[-6,5],[6,5],[-6,-5],[6,-5]])_lamp(g,lx,lz,3.2);
}

function buildNgoMon(){
  // Truc toa can huong ton: mat tien dong-nam khoang 143 do la ban.
  const g=new THREE.Group();g.rotation.y=0.646;sceneRef.add(g);
  const brick=day?'#b45a38':'#8a4230', brick2=day?'#9c4a2e':'#74331f',
        stone=day?'#d8cdb4':'#a99f88', red=day?'#c22e22':'#a01f1a',
        cream=day?'#f2e3ba':'#d9c69a', gold=day?'#f2b705':'#ffb703',
        green=day?'#1e8a5a':'#147a52', plaza=day?'#e3d7bd':'#4a4258';
  _box(g,120,0.35,95,0,0.17,38,plaza,{noShadow:true});
  _box(g,120,0.4,16,0,0.2,78,day?'#35c759':'#0da678',{noShadow:true});
  for(const x of[-42,-24,24,42])for(const z of[30,58])_lamp(g,x,z,6);
  // Dai chu U: day 57,77 m, canh 27,06 m, cao gan 5 m, lom ve phia truoc.
  _box(g,57.77,5,14,0,2.5,-6.53,brick);
  for(const sx of[-1,1])_box(g,13,5,27.06,sx*22.39,2.5,0,brick);
  _box(g,58.5,0.55,14.7,0,5.25,-6.53,stone);
  for(const sx of[-1,1])_box(g,13.7,0.55,27.8,sx*22.39,5.25,0,stone);
  _box(g,58.2,0.8,0.7,0,0.4,0.75,brick2);
  // Ba cua thang o day U, cua giua vang, hai cua ben do.
  const gate=(w,h,door)=>_canvasTex(256,384,(x,cw,ch)=>{
    x.fillStyle=brick;x.fillRect(0,0,cw,ch);
    x.strokeStyle='rgba(255,225,190,.30)';x.lineWidth=2;
    for(let r=0;r<12;r++){x.beginPath();x.moveTo(0,r*32);x.lineTo(cw,r*32);x.stroke();}
    x.fillStyle=stone;x.beginPath();
    x.moveTo(38,ch);x.lineTo(38,120);x.arc(cw/2,120,cw/2-38,Math.PI,0);
    x.lineTo(cw-38,ch);x.closePath();x.fill();
    x.fillStyle=door;x.beginPath();
    x.moveTo(52,ch);x.lineTo(52,126);x.arc(cw/2,126,cw/2-52,Math.PI,0);
    x.lineTo(cw-52,ch);x.closePath();x.fill();
    x.fillStyle='rgba(0,0,0,.45)';x.fillRect(cw/2-3,90,6,ch-90);
    x.fillStyle='#ffd166';
    for(let r=0;r<5;r++)for(const px of[cw/2-34,cw/2+34]){
      x.beginPath();x.arc(px,190+r*42,7,0,7);x.fill();}
  });
  const glow={emissive:day?0:0xffb703,ei:day?0:0.4};
  _plane(g,4.6,4.9,0,2.45,0.56,gate(4.6,4.9,day?'#e8a90c':'#ffd166'),glow);
  for(const sx of[-1,1]){
    _plane(g,3.8,4.4,sx*9.5,2.2,0.56,gate(3.8,4.4,red),glow);
    // Hai cua quanh trong canh U, mo vao long chu U.
    _plane(g,3.4,3.9,sx*15.82,1.95,7.5,gate(3.4,3.9,'#5d2c1a'),
      {ry:-sx*Math.PI/2,...glow});
    _plane(g,7,4.6,sx*22.39,2.3,13.6,_archTex(brick,day?'#3a1c10':'#ffd166',2),glow);
  }
  // Lan can hoa tren me dai de tach dai khoi lau khi nhin xa.
  const bal=(w,d,x,z)=>{
    _box(g,w,0.75,d,x,5.9,z,day?'#2a9d8f':'#177e70');
    _box(g,w,0.16,d+0.15,x,6.35,z,stone);
  };
  bal(57.8,0.45,0,-13.3);bal(31.8,0.45,0,0.35);
  for(const sx of[-1,1]){bal(0.45,27,sx*28.65,0);bal(13,0.45,sx*22.39,13.35);
    bal(0.45,13,sx*15.95,6.8);}
  // Nen lau cao 1,14 m chay theo chu U.
  _box(g,52,1.14,10.5,0,6.1,-7,stone);
  for(const sx of[-1,1])_box(g,9.5,1.14,23,sx*22.39,6.1,-1,stone);
  const winTex=_canvasTex(512,256,(x,w,h)=>{
    x.fillStyle=cream;x.fillRect(0,0,w,h);
    for(let i=0;i<6;i++){
      x.fillStyle=red;x.fillRect(14+i*84,10,12,h-20);
      x.fillStyle=day?'#4a2c18':'#ffd166';
      x.beginPath();x.arc(62+i*84,86,27,0,7);x.fill();
      x.fillRect(38+i*84,132,48,92);
      x.strokeStyle='#8a5a1e';x.lineWidth=5;
      x.beginPath();x.arc(62+i*84,86,27,0,7);x.stroke();
    }
  });
  // Chin bo mai: mot vang o giua, tam xanh con lai, la dau hieu nhan dien.
  const pavilion=(x,z,w,d,roofCol,tall=0,ridgeX=true)=>{
    _box(g,w,2.7,d,x,8.02,z,cream);
    _plane(g,w,2.5,x,8.02,z+d/2+0.06,winTex,glow);
    if(!ridgeX)for(const sx of[-1,1])
      _plane(g,d,2.5,x+sx*(w/2+0.06),8.02,z,winTex,{ry:sx*Math.PI/2,...glow});
    const eave=_gable(g,ridgeX?w+2.2:d+2.2,1.15,ridgeX?d+2.2:w+2.2,
      x,9.95,z,roofCol,{ry:ridgeX?Math.PI/2:0});
    _box(g,w*0.72,1.9+tall*0.5,d*0.72,x,10.6+tall*0.25,z,cream);
    _plane(g,w*0.72,1.7+tall*0.5,x,10.6+tall*0.25,z+d*0.36+0.06,winTex,glow);
    _gable(g,ridgeX?w*0.95:d*0.95,1.9+tall,ridgeX?d*0.95:w*0.95,
      x,12.5+tall*0.75,z,roofCol,{ry:ridgeX?Math.PI/2:0,
      emissive:day?0:(roofCol===gold?0xcc8800:0x0b6e4f),ei:day?0:0.45});
    _box(g,ridgeX?w*0.8:0.5,0.42,ridgeX?0.5:d*0.8,
      x,13.55+tall*1.25,z,roofCol===gold?red:gold);
    for(const cx of[-1,1])for(const cz of[-1,1]){
      const tip=_cone(g,0.32,1.25,x+cx*(w/2+0.75),10.35,z+cz*(d/2+0.75),
        roofCol,{seg:8});
      tip.rotation.z=-cx*0.45;tip.rotation.x=cz*0.45;
    }
    return eave;
  };
  pavilion(0,-7,17,10.5,gold,1.15,true);
  for(const sx of[-1,1]){
    pavilion(sx*15.5,-7,12,9.5,green,0.25,true);
    pavilion(sx*25.5,-7,8.5,9,green,0,true);
    pavilion(sx*22.39,1.5,9,9.5,green,0.15,false);
    pavilion(sx*22.39,10,9,8.5,green,0,false);
  }
  // Cot son do o hang hien truoc de mat tien khong phang.
  for(let x=-25;x<=25;x+=5)_cyl(g,0.24,2.7,x,8.02,-1.55,red,{seg:10});
  for(const sx of[-1,1])for(let z=-4;z<=13;z+=4.25)
    _cyl(g,0.24,2.7,sx*17.35,8.02,z,red,{seg:10});
}

function buildThienMu(){
  // Mat thap huong ve song o phia dong-nam, lay truc khoang 155 do la ban.
  const g=new THREE.Group();g.rotation.y=0.436;sceneRef.add(g);
  const wall=day?'#f0c9a0':'#d9a97e', wall2=day?'#e3ac7d':'#bd875c',
        trim=day?'#fff1d6':'#e8d3a8', tile=day?'#1e9e6a':'#0f7a5c',
        roofRed=day?'#b5502f':'#8a3a24', wood=day?'#7a3b22':'#5d2c1a',
        stone=day?'#b9b0a0':'#7d8590', grass=day?'#35c759':'#0da678';
  _box(g,95,0.4,150,0,0.2,-28,grass,{noShadow:true});
  _box(g,26,0.5,150,0,0.25,-24,day?'#e9dfc8':'#453d58',{noShadow:true});
  for(const x of[-15,15])for(const z of[20,-14,-42])_lamp(g,x,z,5.5);
  // Bac cap va tru bieu o mat truoc de doc duoc truc len doi.
  for(let i=0;i<7;i++)_box(g,13-i*0.4,0.42,2.2,0,0.21+i*0.42,25-i*1.7,stone);
  for(const sx of[-1,1]){
    _box(g,1.5,7.5,1.5,sx*8.5,3.75,24,wall2);
    _cone(g,1.55,1.7,sx*8.5,8.35,24,tile,{seg:4,ry:Math.PI/4});
    _plane(g,1.15,5.6,sx*8.5,3.9,24.79,_canvasTex(96,384,(x,w,h)=>{
      x.fillStyle=wall2;x.fillRect(0,0,w,h);x.fillStyle='#5d2c1a';
      x.textAlign='center';x.font='bold 52px Georgia,serif';
      const s=sx<0?'天':'姥';x.fillText(s,w/2,120);x.fillText('寺',w/2,240);
    }));
  }
  // Thap bat giac 7 tang cao 21,24 m, thu hep dan len dinh.
  _cyl(g,6.4,0.8,0,0.4,8,stone,{seg:8}).rotation.y=Math.PI/8;
  _cyl(g,5.6,0.8,0,1.2,8,stone,{seg:8}).rotation.y=Math.PI/8;
  const niche=(lit)=>_canvasTex(192,320,(x,w,h)=>{
    x.clearRect(0,0,w,h);
    x.fillStyle=trim;x.beginPath();
    x.moveTo(28,h);x.lineTo(28,96);x.arc(w/2,96,w/2-28,Math.PI,0);
    x.lineTo(w-28,h);x.closePath();x.fill();
    x.fillStyle=lit?'#ffd166':'#4a2c18';x.beginPath();
    x.moveTo(42,h);x.lineTo(42,102);x.arc(w/2,102,w/2-42,Math.PI,0);
    x.lineTo(w-42,h);x.closePath();x.fill();
    x.fillStyle=lit?'#fff3d6':'#c98a3d';
    x.beginPath();x.arc(w/2,138,24,0,7);x.fill();
    x.beginPath();x.moveTo(58,h-24);
    x.quadraticCurveTo(w/2,168,w-58,h-24);x.closePath();x.fill();
  });
  const nicheTex=niche(!day);
  let y=1.6;
  for(let i=0;i<7;i++){
    const r=3.95-i*0.29,h=i===0?2.6:2.15;
    const tier=_cyl(g,r,h,0,y+h/2,8,i%2?wall:wall2,{seg:8});
    tier.rotation.y=Math.PI/8;
    const apothem=r*Math.cos(Math.PI/8);
    for(const a of[0,Math.PI/4,-Math.PI/4]){
      const px=Math.sin(a)*(apothem+0.05),pz=8+Math.cos(a)*(apothem+0.05);
      const p=_plane(g,Math.min(1.55,r*0.52),h*0.78,px,y+h/2,pz,nicheTex,
        {ry:a,emissive:day?0:0xffb703,ei:day?0:0.75});
      p.material.transparent=true;
    }
    const eave=_cyl(g,r+0.62,0.42,0,y+h+0.16,8,tile,
      {seg:8,r2:r+0.18,emissive:day?0:0x0b6e4f,ei:day?0:0.5});
    eave.rotation.y=Math.PI/8;
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4+Math.PI/8;
      const tip=_cone(g,0.2,0.8,Math.sin(a)*(r+0.62),y+h+0.42,
        8+Math.cos(a)*(r+0.62),tile,{seg:8});
      tip.rotation.z=-Math.sin(a)*0.45;tip.rotation.x=Math.cos(a)*0.45;
    }
    y+=h+0.22;
  }
  // Dinh thap va bau ruou de ket thuc dung dang silhouette.
  const top=_cyl(g,1.55,1.0,0,y+0.35,8,wall2,{seg:8});
  top.rotation.y=Math.PI/8;
  const cap=_cone(g,2.05,1.1,0,y+1.25,8,tile,{seg:8});
  cap.rotation.y=Math.PI/8;
  _sph(g,0.48,0,y+2.05,8,'#f4b41a',
    {sy:1.35,emissive:0xffb703,ei:day?0.3:1.6});
  _cone(g,0.26,0.8,0,y+2.65,8,'#f4b41a',
    {seg:12,emissive:0xffb703,ei:day?0.3:1.4});
  // Hai lau bia/lau chuong luc giac hai ben san truoc.
  for(const sx of[-1,1]){
    _cyl(g,3.1,0.7,sx*13,0.35,-3,stone,{seg:6});
    for(let k=0;k<6;k++){const a=k*Math.PI/3;
      _cyl(g,0.22,3.4,sx*13+Math.cos(a)*2.35,2.4,-3+Math.sin(a)*2.35,wood,{seg:8});}
    if(sx<0)_sph(g,1.15,sx*13,2.15,-3,'#8a6a2f',{sy:1.25,metal:0.45,rough:0.4});
    else _box(g,1.5,2.6,0.45,sx*13,2.0,-3,stone);
    _cone(g,3.7,1.9,sx*13,5.05,-3,roofRed,{seg:6});
    _sph(g,0.38,sx*13,6.25,-3,'#f4b41a',{emissive:0xffb703,ei:day?0.25:1.2});
  }
  // Tam quan sau thap: tuong ba cua, lau giua hai tang mai.
  _box(g,34,4.6,1.6,0,2.3,-20,wall2);
  _plane(g,34,4.6,0,2.3,-19.14,_archTex(wall2,day?'#3a2412':'#ffd166',5),
    {emissive:day?0:0xffb703,ei:day?0:0.45});
  _box(g,11,5.8,5.5,0,7.3,-20,wood);
  _plane(g,10,5.2,0,7.3,-17.19,_archTex(wood,day?'#2a1808':'#ffd166',3),
    {emissive:day?0:0xffb703,ei:day?0:0.6});
  _gable(g,14.5,2.6,8,0,11.4,-20,roofRed,{ry:Math.PI/2});
  _box(g,7,2.2,4,0,13.2,-20,wood);
  _gable(g,9.5,2.1,6,0,15.2,-20,roofRed,{ry:Math.PI/2});
  for(const sx of[-1,1]){
    _box(g,6,3.6,4.5,sx*14,6.2,-20,wood);
    _gable(g,8,1.9,6.5,sx*14,8.9,-20,roofRed,{ry:Math.PI/2});
  }
  // Chinh dien phia sau, thap hon thap de khong tranh silhouette.
  _box(g,30,1.1,17,0,0.55,-48,stone);
  _box(g,27,6.4,14,0,4.3,-48,creamWall(day));
  function creamWall(d){return d?'#f2e3ba':'#d9c69a';}
  _plane(g,27,6,0,4.3,-40.94,_archTex(creamWall(day),day?'#4a2c18':'#ffd166',7),
    {emissive:day?0:0xffb703,ei:day?0:0.55});
  for(let x=-12;x<=12;x+=4)_cyl(g,0.3,6.4,x,4.3,-40.6,wood,{seg:10});
  _gable(g,32,4.6,17,0,9.8,-48,roofRed,{ry:Math.PI/2});
  _gable(g,24,3.2,12,0,13.1,-48,roofRed,{ry:Math.PI/2});
  _box(g,20,0.55,0.7,0,14.85,-48,trim);
  // Thong hai ben san tao khung xanh quanh thap.
  for(const[tx,tz,s]of[[-21,12,1.15],[21,10,1],[-24,-12,1.25],[24,-14,1.1],
      [-20,-38,1.2],[20,-38,1.05]]){
    _cyl(g,0.24*s,4.6*s,tx,2.3*s,tz,'#5d4030',{seg:8});
    _sph(g,3.1*s,tx,6.1*s,tz,day?'#1e9e57':'#0b7a5c',{sy:0.62});
    _sph(g,2.2*s,tx+1.4*s,5.2*s,tz+0.6*s,day?'#35c759':'#12a150',{sy:0.6});
  }
}

function buildTruongTien(){
  // Truc cau bac-nam lech dong: +x ve dau nam khoang 162 do la ban.
  const g=new THREE.Group();g.rotation.y=-1.257;sceneRef.add(g);
  const steel=day?'#d7dee6':'#c8d4e2', steel2=day?'#9fb0c0':'#7d93ab',
        deckCol=day?'#59636e':'#333c47', stone=day?'#a8b0b8':'#667482',
        water=day?'#0e93b8':'#075e82', bank=day?'#2fa84f':'#0b7a5c';
  const led=['#00bbf9','#7b2ff7','#f15bb5','#ffb703','#00f5d4','#ef476f'];
  _box(g,470,0.5,380,0,-0.25,0,water,
    {noShadow:true,emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.4,rough:0.3});
  for(const sx of[-1,1]){
    _box(g,120,3.2,380,sx*268,0.8,0,bank,{noShadow:true});
    _box(g,120,0.8,11,sx*268,2.75,0,deckCol,{noShadow:true});
  }
  // Mat cau dai 402,6 m rong 6 m, giu nguyen ti le that.
  const deckY=6.4;
  _box(g,402.6,0.75,6,0,deckY,0,deckCol);
  const roadTex=_canvasTex(1024,128,(x,w,h)=>{
    x.fillStyle=day?'#46515c':'#2c3540';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#cbd5e1':'#7d8a99';x.fillRect(0,0,w,18);x.fillRect(0,h-18,w,18);
    x.fillStyle='#facc15';x.fillRect(0,h/2-3,w,6);
    x.fillStyle=day?'#f8fafc':'#dbeafe';
    for(let i=0;i<24;i++){x.fillRect(i*44,34,26,5);x.fillRect(i*44,h-39,26,5);}
  },10,1);
  _plane(g,402.6,6,0,deckY+0.4,0,roadTex).rotation.x=-Math.PI/2;
  for(const sz of[-1,1]){
    _beam(g,[-201.3,deckY+1.25,sz*2.92],[201.3,deckY+1.25,sz*2.92],0.09,
      day?'#e2e8f0':'#a5d8ff',{emissive:day?0:0x38bdf8,ei:day?0:0.9,noShadow:true});
    _beam(g,[-201.3,deckY+0.75,sz*2.92],[201.3,deckY+0.75,sz*2.92],0.06,steel2,
      {noShadow:true});
  }
  // Sau nhip 67,1 m: hai vom thep dang luoc o hai ben mat cau.
  const span=402.6/6;
  for(let s=0;s<6;s++){
    const x0=-201.3+s*span;
    const col=day?steel:led[s];
    const opts={emissive:day?0x5d6d7e:parseInt(led[s].slice(1),16),
      ei:day?0.08:1.15,metal:0.5,rough:0.35};
    for(const sz of[-1,1]){
      const top=[],bot=[];
      for(let i=0;i<=14;i++){
        const t=i/14,x=x0+t*span,arc=Math.sin(Math.PI*t);
        top.push([x,deckY+0.55+arc*3.9,sz*3.05]);
        bot.push([x,deckY-0.45-arc*2.15,sz*3.05]);
      }
      _tube(g,top,0.34,col,{seg:56,...opts});
      _tube(g,bot,0.3,day?steel2:col,{seg:56,...opts});
      for(let i=0;i<=8;i++){
        const t=i/8,x=x0+t*span,arc=Math.sin(Math.PI*t);
        _beam(g,[x,deckY-0.45-arc*2.15,sz*3.05],
          [x,deckY+0.55+arc*3.9,sz*3.05],0.13,day?steel2:col,opts);
        if(i<8){
          const t2=(i+1)/8,x2=x0+t2*span,arc2=Math.sin(Math.PI*t2);
          _beam(g,[x,deckY-0.45-arc*2.15,sz*3.05],
            [x2,deckY+0.55+arc2*3.9,sz*3.05],0.09,day?steel2:col,opts);
        }
      }
    }
    // Thanh ngang duoi mat cau noi hai vom, khong che mat cau.
    for(let i=1;i<4;i++){
      const x=x0+span*i/4;
      _beam(g,[x,deckY-1.5,-3.05],[x,deckY-1.5,3.05],0.14,steel2);
    }
  }
  // Nam tru giua song kem ban cong nua luc giac hai ben.
  for(let i=0;i<=6;i++){
    const x=-201.3+i*span;
    if(i>0&&i<6){
      const pier=_cyl(g,3.1,7.4,x,2.4,0,stone,{seg:18});
      pier.scale.set(0.78,1,1.55);
      _box(g,6.4,1.1,11.5,x,5.75,0,stone);
      _box(g,8.5,1.4,13,x,-0.9,0,day?'#7d8a96':'#4c5a68');
      for(const sz of[-1,1]){
        const bal=_cyl(g,2.5,0.55,x,deckY+0.15,sz*4.15,deckCol,{seg:6});
        bal.scale.x=1.25;
        _beam(g,[x-2.6,deckY+1.25,sz*5.9],[x+2.6,deckY+1.25,sz*5.9],0.08,
          day?'#e2e8f0':'#ffd166',{emissive:day?0:0xffb703,ei:day?0:1,noShadow:true});
        _cyl(g,0.09,4.6,x,deckY+2.3,sz*4.7,'#334155',{seg:8});
        _sph(g,0.42,x,deckY+4.85,sz*4.7,day?'#fff7d6':'#ffd166',
          {emissive:0xffb703,ei:day?0.25:2.4,noShadow:true});
      }
    }else{
      _box(g,7,7.6,10.5,x,2.7,0,stone);
      _box(g,9,1.2,12.5,x,6.05,0,stone);
    }
  }
  // Den doc cau o giua moi nhip de dem doc duoc nhip cau.
  for(let s=0;s<6;s++)for(const sz of[-1,1]){
    const x=-201.3+(s+0.5)*span;
    _cyl(g,0.08,4.2,x,deckY+2.1,sz*2.65,'#334155',{seg:8});
    _sph(g,0.38,x,deckY+4.45,sz*2.65,day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.2,noShadow:true});
  }
}

// Bon dia danh: mat tien cuc bo huong +z, xoay theo huong that, don vi met.
function buildChuaCau(){
  const g=new THREE.Group();g.rotation.y=0;sceneRef.add(g);
  const pink=day?'#e8a58c':'#b9785f',pink2=day?'#f2c4a8':'#c98f72',
        wood=day?'#7c3f21':'#5d2f18',wood2=day?'#9c5527':'#74401f',
        tile=day?'#5d4a42':'#40342f',tile2=day?'#776154':'#55453d',
        stone=day?'#9c8f7d':'#6f6659',water=day?'#1f9db4':'#0b6e8c';
  // Kenh nho duoi cau de than cau noi tren mat nuoc.
  _box(g,34,0.3,20,0,-0.15,0,day?'#cbbfa3':'#4a4238',{noShadow:true});
  _box(g,34,0.35,11,0,0,0,water,{noShadow:true,emissive:day?0x0077b6:0x00b4d8,ei:day?0.15:0.45,rough:0.3});
  for(const sz of[-1,1])_box(g,34,0.9,4.5,0,0.45,sz*7.6,day?'#d9c9a8':'#5c5248',{noShadow:true});
  // Tru gach da duoi san vong cung.
  for(const px of[-7.5,-4.5,-1.5,1.5,4.5,7.5])_box(g,1.1,1.6,3.4,px,0.8,0,stone);
  for(const sx of[-1,1])_box(g,2.4,1.8,4.2,sx*8.6,0.9,0,stone);
  // San go vong nhe: tam cao hon hai dau.
  for(let i=0;i<9;i++){const x=-8+i*2,y=1.95-Math.abs(i-4)*0.09;
    const seg=_box(g,2.05,0.28,3,x,y,0,wood2);seg.rotation.z=(4-i)*0.045;}
  // Cot vuong chia bay gian, vach thap hong va ghe dai hai ben.
  for(let i=0;i<=7;i++){const x=-9+i*(18/7);
    for(const sz of[-1,1])_box(g,0.34,2.9,0.34,x,3.35,sz*1.42,wood);}
  for(const sz of[-1,1]){
    _box(g,18,1.05,0.22,0,2.35,sz*1.5,pink);
    _box(g,18,0.16,0.5,0,2.95,sz*1.28,wood2);
    _box(g,18,0.32,0.3,0,4.72,sz*1.42,wood);
    for(let i=0;i<7;i++)_box(g,0.14,0.85,0.14,-7.7+i*2.57,3.85,sz*1.46,wood2);
    _box(g,18,0.14,0.16,0,4.28,sz*1.46,wood2);
  }
  // Ba he mai ngoi: gian giua cao hon, dau mai cong len.
  const roofSeg=(cx,len,baseY,h)=>{
    _gable(g,4.9,h,len,cx,baseY+h/2,0,tile,{ry:Math.PI/2});
    _box(g,len,0.28,0.5,cx,baseY+h+0.1,0,tile2);
    for(const sz of[-1,1]){
      const eave=_box(g,len,0.16,0.9,cx,baseY+0.12,sz*2.55,tile2);
      eave.rotation.x=sz*0.38;
      for(const sx of[-1,1]){
        const tip=_cone(g,0.34,1.5,cx+sx*(len/2-0.2),baseY+0.55,sz*2.75,tile2,{seg:8});
        tip.rotation.z=-sx*0.7;tip.rotation.x=sz*0.35;
      }
    }
    for(let i=0;i<=6;i++)_sph(g,0.17,cx-len/2+0.5+i*(len-1)/6,baseY+h+0.32,0,
      day?'#2a7f9e':'#57c7e8',{emissive:day?0:0x38bdf8,ei:day?0:0.7,seg:10});
  };
  roofSeg(-6,6.2,4.75,1.7);roofSeg(6,6.2,4.75,1.7);roofSeg(0,6.4,5.15,2.0);
  // Luong long tren noc gian giua de nhan dien tu xa.
  for(const sx of[-1,1]){
    _tube(g,[[sx*2.7,7.35,0],[sx*1.6,7.95,0],[sx*0.55,8.05,0]],0.17,
      day?'#c98a2d':'#ffb703',{seg:20,emissive:day?0x8a5a00:0xff9500,ei:day?0.25:1.0});
    _sph(g,0.3,sx*0.5,8.1,0,'#ffe9a8',{emissive:0xffd166,ei:day?0.35:1.7,seg:12});
  }
  // Dau hoi hong hai dau cau, cong vao toi.
  for(const sx of[-1,1]){
    _box(g,0.35,3.1,3.4,sx*9,3.3,0,pink2);
    _gable(g,3.9,1.5,0.4,sx*9,5.55,0,pink,{ry:Math.PI/2});
    _plane(g,1.7,2.5,sx*9.2,3.05,0,_archTex(pink2,day?'#2a1808':'#ffd166',1),
      {ry:sx*Math.PI/2,emissive:day?0:0xffb703,ei:day?0:0.65});
    _sph(g,0.42,sx*9.25,4.75,0,day?'#d97742':'#ffb703',{seg:12,emissive:day?0:0xff9500,ei:day?0:0.8});
  }
  // Mieu nho nhoi ra man bac, mat quay nam ve song.
  _box(g,3.4,2.9,2.6,0,3.35,-2.6,wood);
  _plane(g,2.7,2.5,0,3.3,-1.28,_canvasTex(128,128,(x,w,h)=>{
    x.fillStyle=day?'#3a2412':'#ffd166';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#e8b45a':'#fff3d6';
    x.beginPath();x.arc(64,42,16,0,7);x.fill();
    x.beginPath();x.moveTo(36,116);x.quadraticCurveTo(64,56,92,116);x.closePath();x.fill();
  }),{emissive:day?0:0xffb703,ei:day?0:0.95});
  _plane(g,3.2,0.72,0,5.05,-1.26,_canvasTex(256,64,(x,w,h)=>{
    x.fillStyle='#4a2c14';x.fillRect(0,0,w,h);x.fillStyle='#f4d35e';
    x.textAlign='center';x.font='bold 40px Georgia,serif';x.fillText('來 遠 橋',w/2,46);}),
    {emissive:day?0:0xffb703,ei:day?0:0.7});
  _gable(g,4.3,1.7,3.6,0,5.75,-2.6,tile);
  _box(g,0.45,0.28,3.7,0,6.7,-2.6,tile2);
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const tip=_cone(g,0.3,1.3,sx*2.05,5.25,-2.6+sz*1.7,tile2,{seg:8});
    tip.rotation.z=-sx*0.65;tip.rotation.x=sz*0.4;
  }
  // Tuong canh hai dau: cho phia dong, khi phia tay.
  const statue=(x,z,monkey)=>{
    _box(g,0.62,0.55,0.62,x,2.05,z,stone);
    _sph(g,0.34,x,2.62,z,'#8d9299',{sx:0.85,sy:1.15,sz:0.8,seg:12});
    _sph(g,0.23,x+(monkey?0:0.16),3.08,z,'#9aa1a8',{seg:12});
    if(monkey)for(const sz of[-1,1])_sph(g,0.11,x,3.12,z+sz*0.24,'#9aa1a8',{seg:8});
    else _cone(g,0.13,0.42,x+0.42,2.98,z,'#9aa1a8',{seg:8,rz:-Math.PI/2});
    _tube(g,[[x-0.3,2.45,z],[x-0.55,2.8,z+0.15],[x-0.4,3.15,z+0.2]],0.07,'#8d9299',{seg:12});
  };
  statue(7.9,0.95,false);statue(7.9,-0.95,false);
  statue(-7.9,0.95,true);statue(-7.9,-0.95,true);
  // Den long doc hai ben de cau sang ro ban dem.
  for(let i=0;i<7;i++)for(const sz of[-1,1]){
    const lx=-7.7+i*2.57;
    _sph(g,0.3,lx,4.25,sz*1.85,i%2?'#ffd166':'#ef476f',
      {sy:1.2,seg:12,emissive:i%2?0xffb703:0xef476f,ei:day?0.18:1.9,noShadow:true});
  }
  for(const x of[-12,12])for(const sz of[-1,1])_lamp(g,x,sz*7.6,4.2);
}
function buildCauVang(){
  const g=new THREE.Group();g.rotation.y=Math.PI/2;sceneRef.add(g);
  const gold=day?'#f7b500':'#ffb703',gold2=day?'#d98e00':'#f59e0b',
        wood=day?'#b07a45':'#8a5a30',stone=day?'#8f978c':'#6d7a6e',
        stone2=day?'#767f74':'#59665c',moss=day?'#3fae5a':'#15965f',
        grass=day?'#2fa84f':'#0b7a5c',grass2=day?'#1e8a44':'#086e52';
  const goldOpts={emissive:day?0x9a6200:0xff9500,ei:day?0.16:0.75,metal:0.42,rough:0.35};
  // Suon nui xanh duoi cau, mat dat thap hon mat cau khoang hai muoi met.
  const slope=_box(g,190,3,115,0,-1.5,-6,grass,{noShadow:true});slope.rotation.x=0.1;
  const slope2=_box(g,190,3,60,0,-5,42,grass2,{noShadow:true});slope2.rotation.x=0.24;
  let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<46;i++){
    const x=(rnd()-0.5)*170,z=-48+rnd()*95,y=2.2-z*0.09;
    if(Math.abs(z-(20-Math.abs(x)*0.35))<9)continue;
    _cyl(g,0.22,2.2,x,y+1,z,day?'#6e4a26':'#4c3319',{seg:6,noShadow:true});
    _cone(g,1.7+rnd()*1.4,5+rnd()*3,x,y+5,z,i%3?grass2:moss,{seg:9,noShadow:true});
  }
  for(let i=0;i<18;i++)_sph(g,1+rnd()*2,(rnd()-0.5)*160,0.6,-42+rnd()*80,stone2,
    {sy:0.55,seg:10,noShadow:true});
  // Mat cau cong tron dai 150 m, rong 5 m: loi di go giua, bon hoa hai ben.
  const R=58,A=1.29,deckY=25;
  const pt=(a,off=0,y=deckY)=>[Math.sin(a)*(R+off),y,Math.cos(a)*(R+off)-38];
  for(let i=0;i<40;i++){
    const a=-A+(i+0.5)*(2*A/40),p=pt(a);
    const seg=_box(g,3.85,0.55,5,p[0],deckY,p[2],wood);seg.rotation.y=a;
    const under=_box(g,3.85,0.8,3.4,p[0],deckY-0.65,p[2],gold2,goldOpts);under.rotation.y=a;
    for(const s of[-1,1]){
      const fp=pt(a,s*2);
      const bed=_box(g,3.85,0.5,1,fp[0],deckY+0.42,fp[2],
        (i+(s>0?1:0))%3===0?(day?'#9b5de5':'#c77dff'):moss,
        {emissive:day?0:0x7b2cbf,ei:day?0:0.35,noShadow:true});
      bed.rotation.y=a;
    }
  }
  // Lan can vang hai ben va tru thep manh.
  for(const s of[-1,1]){
    for(const[off,y,r]of[[2.48,1.15,0.14],[2.48,0.6,0.08]]){
      const pts=[];for(let i=0;i<=32;i++)pts.push(pt(-A+i*(2*A/32),s*off,deckY+y));
      _tube(g,pts,r,gold,{seg:96,...goldOpts,noShadow:true});
    }
    for(let i=0;i<=28;i++){const p=pt(-A+i*(2*A/28),s*2.48);
      _cyl(g,0.07,1.15,p[0],deckY+0.58,p[2],gold,{seg:6,noShadow:true,...goldOpts});}
  }
  for(let i=0;i<7;i++){
    const a=-1.05+i*0.35,p=pt(a);
    _beam(g,[p[0],deckY-0.8,p[2]],[p[0]*1.04,1.5,p[2]-3],0.42,day?'#cbd5e1':'#93c5fd',
      {emissive:day?0:0x38bdf8,ei:day?0:0.55});
    _box(g,3.4,1.2,3.4,p[0]*1.04,1.2,p[2]-3,stone2);
  }
  // Hai ban tay da: long ban tay do duoi mat cau, ngon cong len ngoai.
  const hand=(a,mirror)=>{
    const c=pt(a),n=[Math.sin(a),Math.cos(a)],t=[Math.cos(a),-Math.sin(a)];
    const P=(to,no,y)=>[c[0]+t[0]*to+n[0]*no,y,c[2]+t[1]*to+n[1]*no];
    _tube(g,[P(0,-17,0),P(0,-10,7),P(0,-4.5,15),P(0,-1,deckY-3.4)],3.1,stone2,{seg:36});
    const palm=_sph(g,4.6,...P(0,0,deckY-3.2),stone,{sx:1.7,sy:0.62,sz:1.05,seg:20});
    palm.rotation.y=a;
    for(let f=0;f<4;f++){
      const to=(f-1.5)*3.1,len=1-Math.abs(f-1.5)*0.13;
      _tube(g,[P(to,-3.6,deckY-3.6),P(to,0.5,deckY-2.9),P(to,4.3,deckY+0.6),
               P(to,4.9,deckY+4.6*len),P(to,3.7,deckY+7.6*len)],1.32,stone,{seg:40});
      _sph(g,1.42,...P(to,3.7,deckY+7.6*len),stone2,{seg:14});
      _sph(g,0.75,...P(to+0.7,4.9,deckY+3.4*len),moss,{sy:0.5,seg:10,noShadow:true});
      _sph(g,0.6,...P(to-0.8,2.2,deckY-1.6),moss,{sy:0.45,seg:10,noShadow:true});
    }
    const th=mirror*7.2;
    _tube(g,[P(th,-2.5,deckY-3.8),P(th*0.92,-5.2,deckY-0.6),P(th*0.82,-5.6,deckY+3.4),
             P(th*0.7,-4.4,deckY+5.6)],1.45,stone,{seg:36});
    _sph(g,1.5,...P(th*0.7,-4.4,deckY+5.6),stone2,{seg:14});
    for(let i=0;i<7;i++)_sph(g,0.7+rnd()*0.8,...P((rnd()-0.5)*11,-2+rnd()*4,deckY-1.4-rnd()*3),
      i%2?moss:stone2,{sy:0.45,seg:9,noShadow:true});
    if(!day)_sph(g,0.55,...P(0,5.6,deckY+2.2),'#ffd166',
      {emissive:0xffb703,ei:2.2,noShadow:true,seg:10});
  };
  hand(-0.52,-1);hand(0.52,1);
  for(const a of[-1.22,-0.85,0,0.85,1.22]){const p=pt(a,-4.2);_lamp(g,p[0],p[2],4.6);}
}
function buildLandmark81(){
  const g=new THREE.Group();g.rotation.y=0.7;sceneRef.add(g);
  const glassTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=day?'#7fc4d8':'#16324a';x.fillRect(0,0,w,h);
    for(let r=0;r<12;r++)for(let i=0;i<8;i++){
      x.fillStyle=day?((i+r)%3?'#a8dcec':'#5d9db8'):(((i*7+r*13)%5<2)?'#ffd166':'#1d425f');
      x.fillRect(4+i*32,4+r*21,25,15);}
    x.fillStyle=day?'rgba(255,255,255,.75)':'rgba(140,220,255,.8)';
    for(let i=0;i<=8;i++)x.fillRect(i*32-1,0,2,h);
  },1,10);
  const glassMat=_mat('#ffffff',{map:glassTex,rough:0.32,metal:0.22,
    emissive:day?0x1d5a73:0xffb703,ei:day?0.12:0.34,emissiveMap:day?null:glassTex});
  const trim=day?'#e8f2f5':'#a8c8d8',podium=day?'#bfe0ea':'#2c4a63';
  // De trung tam thuong mai sau tang, san rong hon than thap.
  _box(g,96,1,84,0,0.5,6,day?'#d9e6c8':'#2c3a4a',{noShadow:true});
  _box(g,86,17,64,0,8.5,4,podium,{mat:glassMat});
  _box(g,90,1.4,68,0,17.6,4,trim);
  _plane(g,34,4.6,0,12.5,36.08,_canvasTex(512,80,(x,w,h)=>{
    x.fillStyle=day?'#0b3d5c':'#081c2c';x.fillRect(0,0,w,h);x.fillStyle='#ffd166';
    x.textAlign='center';x.font='bold 48px Arial,sans-serif';x.fillText('VINCOM',w/2,56);}),
    {emissive:0xffb703,ei:day?0.25:1.1});
  for(const x of[-36,-18,18,36])_lamp(g,x,42,7);
  // Luoi sau nhan sau o chin met: ong ngoai thap, ong giua cao dan len dinh.
  const heights=[
    [150,185,215,225,190,155],
    [190,255,300,310,260,195],
    [220,305,372,388,315,228],
    [228,315,388,396,308,220],
    [195,262,308,300,252,188],
    [155,192,222,215,186,150]];
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=(i-2.5)*9,z=(j-2.5)*9,h=heights[j][i];
    _box(g,8.65,h,8.65,x,h/2,z,'#ffffff',{mat:glassMat});
    _box(g,8.9,0.9,8.9,x,h+0.45,z,trim);
    if(h<330)_box(g,7.6,0.7,7.6,x,h+1.15,z,day?'#2fbf71':'#0e9f7a',{noShadow:true});
    if(!day&&h>280)_box(g,9.0,0.55,9.0,x,h-6,z,'#ffd166',
      {emissive:0xffb703,ei:1.5,noShadow:true});
  }
  // Vien sang doc goc de bo tre ro net ban dem.
  if(!day)for(const sx of[-1,1])for(const sz of[-1,1])
    _beam(g,[sx*27.1,18,sz*27.1],[sx*27.1,205,sz*27.1],0.32,'#7dd3fc',
      {emissive:0x38bdf8,ei:1.6,noShadow:true});
  // Chop trung tam toi dung cao do kien truc, angten manh tren cung.
  const spire=_cyl(g,7.2,65.2,0,428.6,0,day?'#9fd4e8':'#2c5a7c',
    {r2:0.55,seg:4,rough:0.3,metal:0.3,emissive:day?0x1d5a73:0x38bdf8,ei:day?0.15:0.85});
  spire.rotation.y=Math.PI/4;
  _cyl(g,0.32,8.3,0,465.35,0,trim,{seg:8});
  _sph(g,0.85,0,469.5,0,'#ff4757',{emissive:0xff2233,ei:day?0.4:2.4,seg:12,noShadow:true});
  if(!day){
    const crown=new THREE.PointLight(0xffc46b,2600,420,1.8);
    crown.position.set(0,405,0);g.add(crown);
  }
}
function buildBitexco(){
  const g=new THREE.Group();g.rotation.y=0.35;sceneRef.add(g);
  const glassTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=day?'#6fb7c9':'#14304a';x.fillRect(0,0,w,h);
    for(let r=0;r<10;r++)for(let i=0;i<10;i++){
      x.fillStyle=day?((i+r)%3?'#9fd8e8':'#4d94ad'):(((i*5+r*11)%5<2)?'#ffd166':'#1d425f');
      x.fillRect(3+i*25,3+r*25,19,18);}
    x.fillStyle=day?'rgba(255,255,255,.8)':'rgba(140,220,255,.85)';
    for(let r=0;r<=10;r++)x.fillRect(0,r*25-1,w,2);
  },6,2);
  const glassMat=_mat('#ffffff',{map:glassTex,rough:0.3,metal:0.24,
    emissive:day?0x1d5a73:0xffb703,ei:day?0.12:0.32,emissiveMap:day?null:glassTex});
  const trim=day?'#e8f2f5':'#a8c8d8';
  _box(g,92,0.8,78,0,0.4,4,day?'#d9dfd2':'#333c4a',{noShadow:true});
  // De thuong mai nam tang, mat kinh sang.
  _box(g,64,19,50,0,9.5,2,'#ffffff',{mat:glassMat});
  _box(g,67,1.3,53,0,19.6,2,trim);
  _plane(g,26,4,0,14.5,27.08,_canvasTex(512,80,(x,w,h)=>{
    x.fillStyle=day?'#0b3d5c':'#081c2c';x.fillRect(0,0,w,h);x.fillStyle='#ffd166';
    x.textAlign='center';x.font='bold 46px Arial,sans-serif';x.fillText('BITEXCO',w/2,55);}),
    {emissive:0xffb703,ei:day?0.25:1.1});
  for(const x of[-28,-14,14,28])_lamp(g,x,34,6.5);
  // Than bup sen: mat cat elip phong giua, thon dan va lech nhe ve sau khi len cao.
  const prof=[[0,17.5],[30,20],[70,20.8],[110,19.5],[150,17.4],[185,14.9],[215,11.9],[240,8.1],[255,4.7],[262.5,1.4]];
  const radiusAt=y=>{
    for(let i=1;i<prof.length;i++)if(y<=prof[i][0]){
      const[y0,r0]=prof[i-1],[y1,r1]=prof[i];return r0+(r1-r0)*(y-y0)/(y1-y0);}
    return 1.6;
  };
  for(let y=0;y<262.5;y+=10.5){
    const h=Math.min(10.5,262.5-y),shift=-Math.pow((y+h/2)/262.5,2)*7;
    const seg=_cyl(g,radiusAt(y),h,shift*0.35,y+h/2,shift,'#ffffff',
      {r2:radiusAt(y+h),seg:30,mat:glassMat});
    seg.scale.x=1.15;seg.scale.z=0.88;
  }
  // Duong vien doc theo canh sen de thay ro dang thon ban dem.
  for(const sx of[-1,1]){
    const pts=[];for(let y=8;y<=252;y+=16)
      pts.push([sx*radiusAt(y)*1.15-Math.pow(y/262.5,2)*2.45,y,-Math.pow(y/262.5,2)*7]);
    _tube(g,pts,0.34,day?'#dff4fa':'#7dd3fc',
      {seg:64,emissive:day?0x38bdf8:0x00b4d8,ei:day?0.25:1.5,noShadow:true});
  }
  _sph(g,1.0,-2.45,262.5,-7,'#ff4757',{emissive:0xff2233,ei:day?0.4:2.3,seg:12,noShadow:true});
  // San truc thang man nam o cao do 191 m, nhoi 22 m khoi mat tien.
  const padY=191,faceZ=radiusAt(padY)*0.88-Math.pow(padY/262.5,2)*7;
  const pad=_cyl(g,11,1.7,0,padY,faceZ+11,day?'#5d6b76':'#3d4a56',
    {seg:36,rough:0.55,metal:0.3});
  pad.scale.z=2;
  const padTop=_plane(g,17,34,0,padY+0.92,faceZ+11,_canvasTex(256,512,(x,w,h)=>{
    x.clearRect(0,0,w,h);x.strokeStyle='#facc15';x.lineWidth=10;
    x.beginPath();x.ellipse(w/2,h/2,104,225,0,0,7);x.stroke();
    x.fillStyle='#ffffff';x.textAlign='center';x.font='bold 150px Arial,sans-serif';
    x.fillText('H',w/2,h/2+54);}),
    {emissive:day?0:0xffd166,ei:day?0:0.75});
  padTop.rotation.x=-Math.PI/2;
  for(const sx of[-1,1]){
    _beam(g,[sx*8.5,padY-0.6,faceZ+19],[sx*10.5,padY-17,faceZ-4],0.55,trim);
    _beam(g,[sx*10.2,padY-0.6,faceZ+8],[sx*12,padY-13,faceZ-5],0.45,trim);
  }
  _beam(g,[0,padY-0.8,faceZ+21.4],[0,padY-19,faceZ-3],0.6,trim);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    _sph(g,0.42,Math.cos(a)*10.6,padY+1.05,faceZ+11+Math.sin(a)*21.2,
      i%2?'#ffd166':'#ff6b6b',{emissive:i%2?0xffb703:0xff2233,ei:day?0.3:2.1,seg:8,noShadow:true});
  }
  if(!day){
    const glow=new THREE.PointLight(0x7dd3fc,1500,300,1.8);
    glow.position.set(0,205,55);g.add(glow);
  }
}

// Bon dia danh: mat tien huong +z cuc bo, kich thuoc met that, xoay theo huong that.
function buildToaThanh(){
  // Mat tien huong tay: rotation.y=-PI/2 dua +z cuc bo ve phia tay.
  const g=new THREE.Group();g.rotation.y=-Math.PI/2;sceneRef.add(g);
  const cream=day?'#f7e3ac':'#d9bd7f',pink=day?'#f49ac1':'#c96a96',pink2=day?'#e75480':'#a83a63',
        blue=day?'#2a9d8f':'#177e70',blue2=day?'#1d6f8e':'#155e75',roof=day?'#c65d21':'#8e3b16',
        gold=day?'#f4b41a':'#ffb703',dark='#3a2412',plaza=day?'#e9dfc8':'#453d58',
        grass=day?'#35c759':'#0da678';
  const winLit={emissive:day?0:0xffb703,ei:day?0:0.55};
  // San truoc dai de mat tien doc duoc tu xa, co cot phuon o truc giua.
  _box(g,90,0.4,150,0,0.2,115,plaza,{noShadow:true});
  _box(g,26,0.55,150,-58,0.28,115,grass,{noShadow:true});
  _box(g,26,0.55,150,58,0.28,115,grass,{noShadow:true});
  for(const x of[-24,24])for(const z of[70,105,140,172])_lamp(g,x,z,6);
  _cyl(g,0.16,18,0,9,88,'#cbd5e1',{seg:10});
  const bannerTex=_canvasTex(128,512,(x,w,h)=>{
    x.fillStyle='#f4b41a';x.fillRect(0,0,w,h/3);
    x.fillStyle='#1d6f8e';x.fillRect(0,h/3,w,h/3);
    x.fillStyle='#da251d';x.fillRect(0,2*h/3,w,h/3);
    x.fillStyle='#fff3d6';x.beginPath();x.ellipse(w/2,h/2,34,20,0,0,7);x.fill();
    x.fillStyle='#222';x.beginPath();x.arc(w/2,h/2,11,0,7);x.fill();});
  _plane(g,1.2,12,0.75,11.5,88,bannerTex,{emissive:day?0:0xffb703,ei:day?0:0.3});
  // Nen cao 1,8 m, than dai 97,5 m rong 22 m theo truc z.
  _box(g,24,1.8,99.5,0,0.9,0,day?'#d9c9a3':'#8d7c5c');
  for(let i=0;i<4;i++)_box(g,14-i*2,0.45,2.4,0,0.22+i*0.45,51.5-i*0.7,cream);
  // Than chinh: tuong kem, cua vom hai ben, cot hong quanh rong xanh.
  _box(g,19,10.5,72,0,7.05,-4,cream);
  const sideTex=_archTex(cream,day?'#4a2c14':'#ffd166',9,1,!day);
  for(const sx of[-1,1]){
    _plane(g,70,9.5,sx*9.56,6.8,-4,sideTex,{ry:sx*Math.PI/2,...winLit});
    for(let i=0;i<10;i++){
      const z=30-i*7.6;
      _cyl(g,0.62,10.5,sx*10.6,7.05,z,pink,{seg:14});
      _cyl(g,0.85,0.7,sx*10.6,12.1,z,gold,{seg:14});
      _cyl(g,0.85,0.7,sx*10.6,2.1,z,blue,{seg:14});
      // Vong rong xanh quanh cot doc duoc o zoom gan.
      const pts=[];for(let k=0;k<=16;k++){const a=k/16*Math.PI*4;
        pts.push([sx*10.6+Math.cos(a)*0.78,2.8+k/16*8.4,z+Math.sin(a)*0.78]);}
      _tube(g,pts,0.17,blue,{seg:48,emissive:day?0:0x2a9d8f,ei:day?0:0.5});
    }
    _box(g,1.2,1,74,sx*10.6,12.7,-4,pink2);
  }
  // Mai ngoi do hai doc chay doc than, diem xanh tren song mai.
  _gable(g,23,4.2,76,0,14.4,-4,roof);
  _box(g,1.8,0.9,76,0,16.7,-4,blue2);
  for(let i=0;i<9;i++)_sph(g,0.55,0,17.4,28-i*8,gold,{emissive:0xffb703,ei:day?0.25:1.2});
  // Thap giua noc than cao toi 17 m.
  _cyl(g,3.4,3.6,0,16.4,-4,cream,{seg:8});
  _plane(g,5.4,3.2,0,16.4,-0.55,_archTex(cream,day?dark:'#ffd166',3),winLit);
  _cone(g,4.4,2.6,0,19.5,-4,blue2,{seg:8});
  _sph(g,0.6,0,21,-4,gold,{emissive:0xffb703,ei:day?0.3:1.5});
  // Hai thap mat tien sau tang, noc 27 m, dinh ho lo 28,2 m.
  for(const sx of[-1,1]){
    const tx=sx*7.6,tz=43;
    _box(g,7.6,25.2,7.6,tx,14.4,tz,cream);
    const tierCols=[pink,blue,gold,pink,blue,gold];
    for(let t=0;t<6;t++){
      const y=4.6+t*4.05;
      _box(g,8.5,0.75,8.5,tx,y+1.75,tz,tierCols[t]);
      _plane(g,5.6,3.1,tx,y,tz+3.86,_archTex(cream,day?dark:'#ffd166',2),winLit);
      _plane(g,5.6,3.1,tx+sx*3.86,y,tz,_archTex(cream,day?dark:'#ffd166',2),
        {ry:sx*Math.PI/2,...winLit});
      for(const cx of[-1,1])_cyl(g,0.42,3.6,tx+cx*3.6,y,tz+3.6,pink,{seg:10});
    }
    _cone(g,5.9,2.6,tx,28.3-1.3,tz,roof,{seg:4,ry:Math.PI/4});
    _cyl(g,0.34,1.5,tx,27.45,tz,gold,{seg:10});
    _sph(g,0.62,tx,28.2-0.62,tz,gold,{emissive:0xffb703,ei:day?0.35:1.7});
  }
  // Khoi giua mat tien cao 14 m, Thien Nhan tren cua chinh.
  _box(g,8.6,12.2,7,0,7.9,44,cream);
  _gable(g,9.6,2.6,8,0,15.2,44,roof);
  _plane(g,6.4,8.6,0,6.2,47.56,_archTex(cream,day?'#2a1808':'#ffd166',1),winLit);
  const eyeTex=_canvasTex(256,256,(x)=>{
    x.fillStyle=cream;x.fillRect(0,0,256,256);
    x.strokeStyle='#1d6f8e';x.lineWidth=10;
    x.beginPath();x.moveTo(128,22);x.lineTo(232,214);x.lineTo(24,214);x.closePath();x.stroke();
    x.fillStyle='#fffdf2';x.beginPath();x.ellipse(128,140,72,42,0,0,7);x.fill();
    x.strokeStyle='#7a4a21';x.lineWidth=7;x.stroke();
    x.fillStyle='#1d6f8e';x.beginPath();x.arc(128,140,27,0,7);x.fill();
    x.fillStyle='#111';x.beginPath();x.arc(128,140,13,0,7);x.fill();});
  _plane(g,6.8,6.8,0,12.6,47.58,eyeTex,{emissive:day?0:0xffd166,ei:day?0:0.75});
  for(const sx of[-1,1])_cyl(g,0.55,12.2,sx*4.5,7.9,47.2,pink,{seg:12});
  // Thap cuoi bat giac cao 19 m, cua vom quanh, chop xanh.
  _cyl(g,8.6,13.5,0,8.55,-41,cream,{seg:8});
  _cyl(g,9.4,1.1,0,15.7,-41,pink2,{seg:8});
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    _plane(g,4.6,8.5,Math.sin(a)*8.05,8.4,-41+Math.cos(a)*8.05,
      _archTex(cream,day?dark:'#ffd166',1),{ry:a,...winLit});
    _cyl(g,0.5,13.5,Math.sin(a+Math.PI/8)*8.6,8.55,-41+Math.cos(a+Math.PI/8)*8.6,pink,{seg:10});
  }
  _cone(g,8.2,2.9,0,17.65,-41,blue2,{seg:8});
  _sph(g,0.55,0,19.15,-41,gold,{emissive:0xffb703,ei:day?0.3:1.6});
  // Qua cau xanh co Thien Nhan o sau thap cuoi de doc tu phia dong.
  _sph(g,1.65,0,10.5,-49.8,blue2,{emissive:day?0x155e75:0x38bdf8,ei:day?0.25:0.9});
  _plane(g,2.6,2.6,0,10.5,-51.5,eyeTex,{ry:Math.PI,emissive:day?0:0xffd166,ei:day?0:0.7});
}

function buildNinhKieu(){
  // Tuong quay dong nam ra song: rotation.y=PI/4, cau o phia dong bac thanh -x cuc bo.
  const g=new THREE.Group();g.rotation.y=Math.PI/4;sceneRef.add(g);
  const bronze=day?'#8a5a2b':'#a8763e',bronze2=day?'#6e4520':'#7c5527',
        stone=day?'#b9b4a6':'#8d887a',stone2=day?'#8f8a80':'#6d7682',
        grass=day?'#35c759':'#0da678',plaza=day?'#e9dfc8':'#453d58',
        water=day?'#0e93b8':'#075e82',deck=day?'#d7dde3':'#5b6b7c';
  const bronzeOpts={metal:0.55,rough:0.42,emissive:day?0x3a2408:0xff9500,ei:day?0.12:0.4};
  // Mat song phia truoc tuong va duoi cau, bo ke doc cong vien.
  _box(g,760,0.5,340,-90,-0.25,205,water,{noShadow:true,
    emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.4,rough:0.3});
  _box(g,420,0.5,760,-560,-0.25,-40,water,{noShadow:true,
    emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.4,rough:0.3});
  _box(g,190,0.5,74,10,0.25,-8,grass,{noShadow:true});
  _box(g,120,0.65,44,0,0.33,-4,plaza,{noShadow:true});
  _box(g,190,1.4,3,10,0.7,30,stone2);
  for(const x of[-70,-42,42,70])for(const z of[-24,18])_lamp(g,x,z,6);
  for(const[tx,tz]of[[-56,-18],[-34,14],[36,-20],[58,12],[78,-14]]){
    _cyl(g,0.32,3.4,tx,1.7,tz,'#6e4520',{seg:8});
    _sph(g,3.1,tx,5.6,tz,day?'#1e9e57':'#0b7a5c',{sy:0.82});
    _sph(g,2.2,tx+1.8,4.6,tz+1,day?'#2fbf71':'#12a150',{sy:0.8});
  }
  // Be cao 3,6 m, tuong dong cao 7,2 m, tay phai vay cao.
  _box(g,11,1,11,0,0.5,0,stone2);
  _box(g,7.5,2.6,7.5,0,2.3,0,stone);
  _box(g,8.6,0.5,8.6,0,3.85,0,stone2);
  _plane(g,6.4,1.7,0,2.3,3.81,_canvasTex(512,128,(x,w,h)=>{
    x.fillStyle=day?'#8f8a80':'#565e6a';x.fillRect(0,0,w,h);
    x.fillStyle='#ffe9a8';x.textAlign='center';x.font='bold 44px Georgia,serif';
    x.fillText('CHỦ TỊCH HỒ CHÍ MINH',w/2,80);}),
    {emissive:day?0:0xffd166,ei:day?0:0.45});
  const by=4.1;
  for(const sx of[-1,1]){
    _cyl(g,0.52,3.1,sx*0.62,by+1.55,0,bronze,{seg:14,...bronzeOpts});
    _box(g,0.85,0.42,1.5,sx*0.62,by+0.21,0.28,bronze2,bronzeOpts);
  }
  const torso=_cyl(g,1.05,2.5,0,by+4.25,0,bronze,{seg:18,r2:0.88,...bronzeOpts});
  torso.scale.z=0.72;
  _box(g,2.15,0.5,1.25,0,by+3.15,0,bronze2,bronzeOpts);
  _sph(g,0.72,0,by+5.95,0,bronze,{sy:1.18,...bronzeOpts});
  _cone(g,0.42,1.15,0,by+5.25,0.52,bronze2,{rx:0.35,seg:12,...bronzeOpts});
  _beam(g,[-0.95,by+5.1,0],[-1.75,by+3.3,0.25],0.34,bronze,bronzeOpts);
  _sph(g,0.4,-1.8,by+3.15,0.28,bronze,bronzeOpts);
  _beam(g,[0.95,by+5.15,0],[1.85,by+6.55,0.3],0.34,bronze,bronzeOpts);
  _sph(g,0.42,1.92,by+6.78,0.32,bronze,bronzeOpts);
  // Cau dai 199 m rong 7,2 m, uon chu S, tam cau cach tuong khoang 330 m.
  const bg=new THREE.Group();bg.position.set(-330,0,0);g.add(bg);
  const pts=[];
  for(let i=0;i<=40;i++){
    const t=i/40,x=-99.5+t*199,z=Math.sin(t*Math.PI*2)*15;
    pts.push([x,6.4+Math.sin(t*Math.PI)*2.2,z]);
  }
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1],mx=(a[0]+b[0])/2,mz=(a[2]+b[2])/2,my=(a[1]+b[1])/2;
    const len=Math.hypot(b[0]-a[0],b[2]-a[2])+0.35;
    const seg=_box(bg,len,1.1,7.2,mx,my,mz,deck);
    seg.rotation.y=-Math.atan2(b[2]-a[2],b[0]-a[0]);
    const lip=_box(bg,len,0.5,7.9,mx,my-0.75,mz,stone2);
    lip.rotation.y=seg.rotation.y;
    if(i%4===0)_cyl(bg,1.5,my+0.5,mx,(my-0.5)/2,mz,stone2,{seg:14});
  }
  const ledCols=['#00f5d4','#f15bb5','#fee440','#00bbf9','#ff8fab'];
  for(const sz of[-1,1]){
    const rail=pts.map(p=>[p[0],p[1]+1.25,p[2]+sz*3.45]);
    _tube(bg,rail,0.14,day?'#e2e8f0':'#a5d8ff',
      {seg:120,emissive:day?0:0x38bdf8,ei:day?0:1.1,noShadow:true});
    const led=pts.map(p=>[p[0],p[1]+0.62,p[2]+sz*3.62]);
    _tube(bg,led,0.17,day?'#cbd5e1':'#f15bb5',
      {seg:120,emissive:day?0:0xf15bb5,ei:day?0:1.5,noShadow:true});
    for(let i=0;i<pts.length;i+=2){
      const p=pts[i];
      _cyl(bg,0.09,1.25,p[0],p[1]+0.62,p[2]+sz*3.45,'#cbd5e1',{seg:6,noShadow:true});
      if(!day)_sph(bg,0.34,p[0],p[1]+1.55,p[2]+sz*3.45,ledCols[(i/2)%5],
        {emissive:0xffffff,ei:1.6,noShadow:true});
    }
  }
  // Hai dai sen o hai phan cau mo rong, sang mau ve dem.
  for(const lx of[-38,38]){
    const t=(lx+99.5)/199,lz=Math.sin(t*Math.PI*2)*15,ly=6.4+Math.sin(t*Math.PI)*2.2;
    _cyl(bg,9.5,1.1,lx,ly-0.2,lz,deck,{seg:28});
    _cyl(bg,1.1,4.6,lx,ly+2.3,lz,day?'#1e9e57':'#0b7a5c',{seg:12});
    for(let ring=0;ring<2;ring++)for(let i=0;i<9;i++){
      const a=i/9*Math.PI*2+ring*0.35,r=ring?4.6:2.9;
      const petal=_sph(bg,2.15,lx+Math.cos(a)*r,ly+5.4+ring*0.9,lz+Math.sin(a)*r,
        ring?(day?'#ff8fab':'#ff5d8f'):(day?'#ffc2d4':'#ff8fab'),
        {sx:0.6,sy:1.65,sz:0.26,emissive:day?0xcc5577:0xff5d8f,ei:day?0.12:0.95});
      petal.rotation.y=-a;petal.rotation.z=Math.cos(a)*(ring?0.68:0.4);
      petal.rotation.x=-Math.sin(a)*(ring?0.68:0.4);
    }
    _cone(bg,1.9,4.6,lx,ly+7.6,lz,day?'#ffe9a8':'#ffd166',
      {seg:16,emissive:0xffb703,ei:day?0.2:1.25});
    if(!day){
      const pl=new THREE.PointLight(0xff8fab,420,85,1.8);
      pl.position.set(lx,ly+11,lz);bg.add(pl);
    }
  }
  for(const ex of[-108,108])_box(bg,18,2.2,26,ex,1.1,ex<0?2:-2,grass,{noShadow:true});
}

function buildMuiCaMau(){
  // Mui tau huong tay nam ra bien Tay: rotation.y=-PI/3, cot moc inland thanh -z cuc bo.
  const g=new THREE.Group();g.rotation.y=-Math.PI/3;sceneRef.add(g);
  const white=day?'#f8f5ec':'#e8e2d2',red=day?'#da251d':'#c81e1e',
        hull=day?'#1d6f8e':'#155e75',hull2=day?'#0b7a5c':'#087f5f',
        granite=day?'#a63d2f':'#7c2d22',stone=day?'#b9b4a6':'#8d887a',
        grass=day?'#1e9e57':'#0b7a5c',plaza=day?'#e9dfc8':'#453d58',
        water=day?'#0e93b8':'#075e82';
  _box(g,340,0.5,260,0,-0.25,150,water,{noShadow:true,
    emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.4,rough:0.3});
  _box(g,150,0.5,430,0,0.25,-150,grass,{noShadow:true});
  _box(g,54,0.65,54,0,0.33,0,plaza,{noShadow:true});
  _box(g,70,1.6,4,0,0.8,28,stone);
  for(const x of[-22,22])for(const z of[-22,18])_lamp(g,x,z,6);
  for(const[tx,tz]of[[-34,-30],[34,-34],[-38,-120],[38,-150],[-30,-230],[32,-260]]){
    _cyl(g,0.3,4.5,tx,2.25,tz,'#5d4037',{seg:8});
    _sph(g,4.4,tx,7,tz,day?'#087f5f':'#065f46',{sy:0.72});
  }
  // Than tau dai 19,2 m, mui nhon ve +z, son xanh do nhu anh that.
  _box(g,7.5,2.2,13,0,2.1,-2.5,hull);
  const bow=_cone(g,3.75,7.5,0,2.1,7.6,hull,{seg:4,ry:Math.PI/4});
  bow.rotation.x=Math.PI/2;bow.scale.y=1;bow.scale.z=0.3;
  _box(g,8.1,0.8,17,0,3.55,-0.5,red,{emissive:day?0x7f1d1d:0xda251d,ei:day?0.15:0.55});
  _box(g,6.4,1.1,12.5,0,4.4,-2.5,white);
  _cyl(g,0.22,17.5,0,12.2,-1,'#8a5a2b',{seg:10});
  // Canh buom trang cao tong 21 m, chu do doc duoc ca hai mat.
  const sailShape=new THREE.Shape();
  sailShape.moveTo(-6.8,4.6);sailShape.quadraticCurveTo(-5.4,13.5,-0.4,20.6);
  sailShape.quadraticCurveTo(4.8,15.5,7.4,5.2);sailShape.quadraticCurveTo(0,3.6,-6.8,4.6);
  const sail=new THREE.Mesh(new THREE.ExtrudeGeometry(sailShape,{depth:0.7,bevelEnabled:false}),
    _mat(white,{emissive:day?0x8a7a5a:0xffd166,ei:day?0.08:0.42,double:true}));
  sail.rotation.y=Math.PI/2;sail.position.x=0.35;
  sail.castShadow=true;sail.receiveShadow=true;g.add(sail);
  const sailTex=_canvasTex(512,640,(x,w,h)=>{
    x.clearRect(0,0,w,h);x.fillStyle='#da251d';x.textAlign='center';
    x.font='bold 74px Georgia,serif';x.fillText('MŨI CÀ MAU',w/2,150);
    x.font='bold 40px Georgia,serif';
    x.fillText("8°37'30\" VĨ ĐỘ BẮC",w/2,235);
    x.fillText("104°43' KINH ĐỘ ĐÔNG",w/2,295);});
  for(const sx of[-1,1]){
    const tp=_plane(g,11.5,14.5,sx*0.78,12.3,0.2,sailTex,
      {ry:sx*Math.PI/2,emissive:day?0:0xff6b6b,ei:day?0:0.5});
    tp.material.transparent=true;
  }
  const flagTex=_canvasTex(256,170,(x,w,h)=>{x.fillStyle='#da251d';x.fillRect(0,0,w,h);
    x.fillStyle='#ffff00';x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?17:42;
      const px=w/2+Math.cos(a)*r,py=h/2+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();});
  const flag=_plane(g,3.6,2.4,0,20.2,-3.2,flagTex,
    {ry:Math.PI/2,emissive:day?0:0xda251d,ei:day?0:0.55});
  flag.rotation.z=0.08;
  _beam(g,[0,20.7,-1],[0,5.2,10.6],0.09,'#e2e8f0',{noShadow:true});
  _beam(g,[0,20.7,-1],[0,5.2,-8.6],0.09,'#e2e8f0',{noShadow:true});
  // Cot moc cach tau khoang 300 m ve phia dat lien: san sao sau canh, tru da do.
  const mg=new THREE.Group();mg.position.set(0,0,-300);g.add(mg);
  _box(mg,64,0.6,64,0,0.3,0,plaza,{noShadow:true});
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2;
    const arm=_box(mg,7,0.85,21,Math.sin(a)*13.5,0.45,Math.cos(a)*13.5,granite);
    arm.rotation.y=a;
    _lamp(mg,Math.sin(a+0.52)*25,Math.cos(a+0.52)*25,5.5);
  }
  _cyl(mg,10.5,0.9,0,0.75,0,stone,{seg:36});
  _box(mg,8.5,1.1,8.5,0,1.55,0,granite);
  _box(mg,6.2,1,6.2,0,2.55,0,stone);
  _box(mg,2.6,4.6,2.6,0,5.35,0,granite,
    {emissive:day?0x4a140c:0xda251d,ei:day?0.12:0.4});
  _box(mg,3.3,0.6,3.3,0,7.9,0,granite);
  const gpsTex=_canvasTex(256,384,(x,w,h)=>{
    x.fillStyle='#a63d2f';x.fillRect(0,0,w,h);x.fillStyle='#ffe9a8';
    x.textAlign='center';x.font='bold 54px Georgia,serif';x.fillText('GPS',w/2,105);
    x.font='bold 72px Georgia,serif';x.fillText('0001',w/2,190);
    x.font='bold 30px Georgia,serif';x.fillText('MỐC TỌA ĐỘ',w/2,265);
    x.fillText('QUỐC GIA',w/2,310);});
  for(const[px,pz,ry]of[[0,1.34,0],[0,-1.34,Math.PI],[1.34,0,Math.PI/2],[-1.34,0,-Math.PI/2]])
    _plane(mg,2.4,3.8,px,5.35,pz,gpsTex,{ry,emissive:day?0:0xffd166,ei:day?0:0.5});
  const star=_cone(mg,0.85,1.7,0,9.05,0,'#ffd166',
    {seg:5,emissive:0xffb703,ei:day?0.35:1.7});
  star.scale.z=0.35;
}
function buildLungCu(){
  // Cua vao huong nam: rotation.y=0, chi dung cot va de, khong dung nui.
  const g=new THREE.Group();g.rotation.y=0;sceneRef.add(g);
  const stone=day?'#9aa3ad':'#6d7682',stone2=day?'#6d7682':'#454a52',
        greenStone=day?'#4a7a6a':'#2f5d4f',dark='#2a2f36',
        plaza=day?'#c9c4b8':'#4a4258',grass=day?'#35c759':'#0da678';
  _cyl(g,17,0.6,0,0.3,0,plaza,{seg:36,noShadow:true});
  _cyl(g,24,0.4,0,0.05,0,grass,{seg:36,noShadow:true});
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2+Math.PI/8;
    _lamp(g,Math.sin(a)*14.5,Math.cos(a)*14.5,5.5);
  }
  for(let i=0;i<5;i++)_box(g,7-i*0.7,0.45,2.2,0,0.22+i*0.45,15.5-i*1.1,stone);
  // De bat giac op phu dieu da xanh, than thon len san vong canh 20,25 m.
  const reliefTex=_canvasTex(256,256,(x,w,h)=>{
    x.fillStyle=day?'#4a7a6a':'#2f5d4f';x.fillRect(0,0,w,h);
    x.strokeStyle='#d9e6c8';x.lineWidth=5;
    for(const r of[92,68,44]){x.beginPath();x.arc(128,128,r,0,7);x.stroke();}
    x.fillStyle='#ffd166';x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?14:34;
      const px=128+Math.cos(a)*r,py=128+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
      x.beginPath();x.arc(128+Math.cos(a)*80,128+Math.sin(a)*80,7,0,7);x.fill();}});
  _cyl(g,6.4,3.2,0,1.6,0,stone2,{seg:8});
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    _plane(g,4.4,2.7,Math.sin(a)*5.95,1.65,Math.cos(a)*5.95,reliefTex,
      {ry:a,emissive:day?0:0xffd166,ei:day?0:0.35});
  }
  _cyl(g,5.4,1,0,3.7,0,stone,{seg:8});
  const shaft=_cyl(g,2.9,13.8,0,11.1,0,day?'#b7c0c8':'#7d8a99',{seg:8,r2:1.9});
  shaft.rotation.y=Math.PI/8;
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    _plane(g,2.2,4.6,Math.sin(a)*2.62,7.6,Math.cos(a)*2.62,reliefTex,
      {ry:a,emissive:day?0:0xffd166,ei:day?0:0.3});
    _plane(g,1.1,2.2,Math.sin(a)*2.18,14.6,Math.cos(a)*2.18,
      _archTex(day?'#b7c0c8':'#7d8a99',day?dark:'#ffd166',1),
      {ry:a,emissive:day?0:0xffb703,ei:day?0:0.65});
  }
  _plane(g,2,3.6,0,2.1,6.06,_archTex(stone2,day?dark:'#ffd166',1),
    {emissive:day?0:0xffb703,ei:day?0:0.6});
  // San vong canh co lan can, can co inox cao 12,9 m toi tong 33,15 m.
  _cyl(g,3.7,0.9,0,18.45,0,stone,{seg:8});
  _cyl(g,3.1,1.35,0,19.55,0,greenStone,{seg:8});
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2;
    _cyl(g,0.09,1.15,Math.sin(a)*3.45,19.45,Math.cos(a)*3.45,'#cbd5e1',{seg:6,noShadow:true});
    if(!day)_sph(g,0.3,Math.sin(a)*3.45,20.15,Math.cos(a)*3.45,'#ffd166',
      {emissive:0xffb703,ei:1.7,noShadow:true});
  }
  const railPts=[];
  for(let i=0;i<=32;i++){const a=i/32*Math.PI*2;
    railPts.push([Math.sin(a)*3.45,20.02,Math.cos(a)*3.45]);}
  _tube(g,railPts,0.09,'#e2e8f0',{seg:96,noShadow:true,
    emissive:day?0:0xffd166,ei:day?0:0.8});
  _cyl(g,0.17,12.9,0,20.25+6.45,0,'#e2e8f0',{seg:12,metal:0.7,rough:0.3});
  _sph(g,0.42,0,33.15,0,'#ffd166',{emissive:0xffb703,ei:day?0.35:1.8});
  const flagTex=_canvasTex(512,342,(x,w,h)=>{x.fillStyle='#da251d';x.fillRect(0,0,w,h);
    x.fillStyle='#ffff00';x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?34:84;
      const px=w/2+Math.cos(a)*r,py=h/2+Math.sin(a)*r;i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();});
  const flag=_plane(g,9,6,4.65,29.9,0,flagTex,
    {emissive:day?0:0xda251d,ei:day?0:0.5});
  flag.rotation.y=0.22;flag.rotation.z=-0.03;
  if(!day){
    const pl=new THREE.PointLight(0xffc46b,520,95,1.8);
    pl.position.set(0,26,14);g.add(pl);
  }
}

// Bon dia danh: truc cau theo +x cuc bo, mat tien nha hat theo +z, met that.

function buildLongBien(){
  // +x ve dau dong-bac khoang 50 do la ban: rotation.y = 90-50 = 40 do.
  const g=new THREE.Group();g.rotation.y=0.698;sceneRef.add(g);
  const steel=day?'#9a7a5e':'#a88468', steel2=day?'#7d624c':'#8a6f58',
        stone=day?'#a89a86':'#7d7668', stone2=day?'#8d7f6c':'#655c50',
        deckCol=day?'#4c423c':'#332e33';
  const deckY=14, halfW=6.16;
  // Nhip thep 1682 m: 78,7 + 9x75 + 8x106,2 xen ke + 78,7, rong 12,33 m.
  const spans=[78.7];
  for(let i=0;i<8;i++)spans.push(75,106.2);
  spans.push(75,78.7);
  const total=spans.reduce((a,b)=>a+b,0);
  // Mat cau: ray don o giua, hai canh ga xe may/di bo hai ben.
  _box(g,total,1.1,12.33,0,deckY-0.55,0,deckCol);
  const deckTex=_canvasTex(1024,128,(x,w,h)=>{
    x.fillStyle=day?'#57504c':'#35313a';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#8a7a68':'#5d564e';x.fillRect(0,10,w,22);x.fillRect(0,h-32,w,22);
    x.fillStyle='#2c2622';x.fillRect(0,h/2-26,w,52);
    x.fillStyle='#6e5136';
    for(let i=0;i<32;i++)x.fillRect(i*32+6,h/2-24,14,48);
    x.fillStyle='#c8ccd2';x.fillRect(0,h/2-13,w,5);x.fillRect(0,h/2+8,w,5);
    x.fillStyle=day?'#e8e2d4':'#ffd166';x.fillRect(0,4,w,4);x.fillRect(0,h-8,w,4);
  },140,1);
  _plane(g,total,12.33,0,deckY+0.03,0,deckTex).rotation.x=-Math.PI/2;
  for(const sz of[-1,1])
    _beam(g,[-total/2,deckY+1.05,sz*halfW],[total/2,deckY+1.05,sz*halfW],0.07,
      day?'#9a8a76':'#ffb703',{emissive:day?0:0xffb703,ei:day?0:0.8,noShadow:true});
  // Gian thep ve bang texture alpha de mat do day ma it mesh cho may yeu.
  const trussTex=_canvasTex(1024,256,(x,w,h)=>{
    x.clearRect(0,0,w,h);
    const topY=t=>34+118*Math.pow(Math.abs(2*t-1),1.6)*0+118*(1-Math.pow(2*t-1,2));
    x.strokeStyle=steel;x.lineCap='round';
    const panels=12;
    for(let i=0;i<panels;i++){
      const x0=i*w/panels,x1=(i+1)*w/panels;
      const y0=topY(i/panels),y1=topY((i+1)/panels);
      x.lineWidth=17;x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke();
      x.lineWidth=11;x.beginPath();x.moveTo(x0,h-8);x.lineTo(x1,y1);x.stroke();
      x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,h-8);x.stroke();
      x.lineWidth=13;x.beginPath();x.moveTo(x0,y0);x.lineTo(x0,h-8);x.stroke();
    }
    x.lineWidth=20;x.beginPath();x.moveTo(0,h-10);x.lineTo(w,h-10);x.stroke();
    x.strokeStyle=steel2;x.lineWidth=7;
    x.beginPath();x.moveTo(0,h-52);x.lineTo(w,h-52);x.stroke();
  });
  // Tru da 20 tru, mat cau cao 13,5 m tren muc nuoc thap.
  let cx=-total/2;
  const pierX=[cx];
  for(const s of spans){cx+=s;pierX.push(cx);}
  for(const px of pierX){
    const pier=_box(g,7,deckY+3,15.5,px,(deckY-3)/2,0,stone);
    pier.scale.x=1;
    _box(g,9,1.6,17,px,deckY-1.4,0,stone2);
    _box(g,10,2.2,18,px,-1.6,0,stone2,{noShadow:true});
    // Cong ngang tren tru noi hai gian, doc duoc khi nhin doc cau.
    _beam(g,[px,deckY+11.4,-halfW+0.4],[px,deckY+11.4,halfW-0.4],0.32,steel);
    _beam(g,[px,deckY+11.4,-halfW+0.4],[px,deckY+7.5,0],0.16,steel2);
    _beam(g,[px,deckY+11.4,halfW-0.4],[px,deckY+7.5,0],0.16,steel2);
  }
  cx=-total/2;
  for(const s of spans){
    const mid=cx+s/2;
    for(const sz of[-1,1]){
      const p=_plane(g,s,12.6,mid,deckY+6.1,sz*(halfW-0.55),trussTex,
        {emissive:day?0:0xcc7722,ei:day?0:0.28});
      p.material.alphaTest=0.32;p.material.transparent=false;
      p.material.side=THREE.DoubleSide;
    }
    cx+=s;
  }
  // Den vang doc cau de dem silhouette gian thep van doc duoc.
  for(let i=0;i<pierX.length;i+=2)for(const sz of[-1,1]){
    const px=pierX[i];
    _cyl(g,0.09,4.6,px,deckY+2.3,sz*(halfW-0.35),'#3a332e',{seg:8});
    _sph(g,0.4,px,deckY+4.85,sz*(halfW-0.35),day?'#fff3d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.6,noShadow:true});
  }
}

function buildNhaHatHaiPhong(){
  // Mat tien quay nam ve quang truong, lech nhe dong: la ban khoang 170 do.
  const g=new THREE.Group();g.rotation.y=0.175;sceneRef.add(g);
  const wall=day?'#f2d492':'#e0b96e', wall2=day?'#e8c476':'#c9a45c',
        trim=day?'#fff6de':'#f7e8bd', roof=day?'#4a6b7a':'#2e4a5e',
        roof2=day?'#6b8a99':'#3d5f73', dark=day?'#4a3421':'#ffd166',
        stone=day?'#9aa3ad':'#6d7682', plaza=day?'#e9dfc8':'#453d58',
        grass=day?'#35c759':'#0da678';
  // Quang truong va dai phun nuoc phia truoc de doc truc mat tien.
  _box(g,120,0.4,78,0,0.2,58,plaza,{noShadow:true});
  _box(g,120,0.45,16,0,0.22,102,grass,{noShadow:true});
  for(const x of[-48,-30,30,48])for(const z of[34,72])_lamp(g,x,z,6);
  _cyl(g,9,0.9,0,0.45,66,stone,{seg:36});
  _cyl(g,7.6,0.55,0,0.95,66,day?'#4fc3e8':'#00b4d8',
    {seg:36,emissive:day?0x0077b6:0x00b4d8,ei:day?0.2:1.1,rough:0.25});
  _cyl(g,0.7,2.6,0,2.2,66,stone,{seg:14});
  const jet=_cone(g,2.6,6,0,6.2,66,'#e8fbff',
    {seg:20,transparent:true,opacity:0.5,emissive:0x90e0ef,ei:day?0.2:0.9,noShadow:true});
  jet.material.side=THREE.DoubleSide;
  for(const sx of[-1,1])for(const[tx,tz]of[[sx*38,52],[sx*38,84],[sx*55,68]]){
    _cyl(g,0.28,4.2,tx,2.1,tz,'#5d4030',{seg:8});
    _sph(g,3.4,tx,6.4,tz,day?'#1e9e57':'#0b7a5c',{sy:0.82});
    _sph(g,2.4,tx+1.6,5.4,tz+0.8,day?'#35c759':'#12a150',{sy:0.8});
  }
  // Than nha uoc 42 x 58 m tu san khau 15x13 m va 400 ghe, nen da cao 1,5 m.
  _box(g,46,1.5,62,0,0.75,0,stone);
  for(let i=0;i<4;i++)_box(g,24-i*1.2,0.38,2.4,0,0.19+i*0.38,32.6-i*1.1,stone);
  _box(g,42,15,58,0,9,0,wall2);
  const facadeTex=_canvasTex(1024,512,(x,w,h)=>{
    x.fillStyle=wall;x.fillRect(0,0,w,h);
    x.fillStyle=trim;x.fillRect(0,0,w,26);x.fillRect(0,h*0.52,w,18);
    x.fillRect(0,h-22,w,22);
    const arch=(cx,top,aw,ah,fill)=>{
      x.fillStyle=trim;x.beginPath();
      x.moveTo(cx-aw/2-9,top+ah);x.lineTo(cx-aw/2-9,top+aw/2);
      x.arc(cx,top+aw/2,aw/2+9,Math.PI,0);x.lineTo(cx+aw/2+9,top+ah);
      x.closePath();x.fill();
      x.fillStyle=fill;x.beginPath();
      x.moveTo(cx-aw/2,top+ah);x.lineTo(cx-aw/2,top+aw/2);
      x.arc(cx,top+aw/2,aw/2,Math.PI,0);x.lineTo(cx+aw/2,top+ah);
      x.closePath();x.fill();
    };
    for(let i=0;i<7;i++){
      const cx=92+i*140;
      arch(cx,52,74,178,dark);
      arch(cx,306,84,178,i===3?(day?'#3a2412':'#ffdf8a'):dark);
      x.fillStyle=trim;x.fillRect(cx-58,36,16,h-58);
      x.beginPath();x.arc(cx,286,17,0,7);x.fill();
      x.fillStyle=wall2;x.beginPath();x.arc(cx,286,10,0,7);x.fill();
    }
  });
  const glow={emissive:day?0:0xffb703,ei:day?0:0.32};
  _plane(g,42,15,0,9,29.08,facadeTex,glow);
  _plane(g,42,15,0,9,-29.08,facadeTex,{ry:Math.PI,...glow});
  for(const sx of[-1,1])
    _plane(g,58,15,sx*21.08,9,0,_archTex(wall,dark,8,2,!day),
      {ry:sx*Math.PI/2,...glow});
  _box(g,44,1.1,60,0,17.05,0,trim);
  // Bon cot trang ap tuong o mat tien la dau hieu nhan dien chinh.
  for(const px of[-15,-5,5,15]){
    _cyl(g,0.85,14.6,px,8.9,29.75,trim,{seg:16});
    _box(g,2.3,1,1.4,px,16.55,29.75,trim);
    _box(g,2.3,1.1,1.4,px,1.95,29.75,stone);
  }
  _box(g,36,1.4,2.2,0,17.9,29.4,trim);
  // Tran hoi tam giac giua mat tien, dan lia vang tren dinh.
  const ped=_gable(g,30,5.2,3.4,0,21.2,28.6,wall);
  _plane(g,26,4.4,0,21.05,30.36,_canvasTex(512,128,(x,w,h)=>{
    x.clearRect(0,0,w,h);x.fillStyle=wall2;
    x.beginPath();x.moveTo(8,h-4);x.lineTo(w/2,6);x.lineTo(w-8,h-4);
    x.closePath();x.fill();
    x.strokeStyle='#b8860b';x.lineWidth=9;
    x.beginPath();x.arc(w/2-34,86,30,Math.PI*0.4,Math.PI*1.65);x.stroke();
    x.beginPath();x.arc(w/2+34,86,30,-Math.PI*0.65,Math.PI*0.6);x.stroke();
    x.lineWidth=5;
    for(const dx of[-18,-6,6,18]){
      x.beginPath();x.moveTo(w/2+dx,48);x.lineTo(w/2+dx,104);x.stroke();}
    x.fillStyle='#f2b705';x.beginPath();x.arc(w/2,42,13,0,7);x.fill();
  }),{emissive:day?0:0xffb703,ei:day?0:0.65}).material.transparent=true;
  _sph(g,0.85,0,24.35,28.6,'#f4b41a',
    {sy:1.3,emissive:0xffb703,ei:day?0.3:1.7});
  // Mai vom xanh xam sau tran hoi, hai canh mai doc thap hon.
  _box(g,30,5,40,0,20,2,wall);
  _plane(g,30,4.6,0,20,22.08,_archTex(wall,dark,5,1,!day),glow);
  const dome=_sph(g,12,0,21.6,0,roof,
    {sy:0.58,emissive:day?0:0x1d6f8e,ei:day?0:0.55,rough:0.45});
  dome.scale.z=1.75;
  _cyl(g,1.7,2.6,0,28.2,0,trim,{seg:14});
  _cone(g,2.4,2.6,0,30.7,0,roof2,{seg:14});
  _sph(g,0.55,0,32.35,0,'#f4b41a',{emissive:0xffb703,ei:day?0.3:1.8});
  for(const sx of[-1,1]){
    _gable(g,13,4.2,52,sx*15.5,19.6,-2,roof2,
      {emissive:day?0:0x1d6f8e,ei:day?0:0.4});
    _box(g,1.2,0.8,52,sx*15.5,21.85,-2,trim);
    for(const pz of[-24,20]){
      _cyl(g,0.5,3.4,sx*20.4,19.2,pz,trim,{seg:10});
      _sph(g,0.72,sx*20.4,21.25,pz,'#f4b41a',
        {emissive:0xffb703,ei:day?0.25:1.5});
    }
  }
}

function buildBaiChay(){
  // +x ve Hon Gai phia dong-nam khoang 100 do la ban: rotation.y = -10 do.
  const g=new THREE.Group();g.rotation.y=-0.175;sceneRef.add(g);
  const conc=day?'#e8edf2':'#c3cfdd', conc2=day?'#b9c4d0':'#8d9db0',
        deckCol=day?'#59636e':'#333c47', cable=day?'#f2f5f8':'#dbeafe';
  const deckY=52;
  // Cau chinh 903 m, so do 36+86+129,5+435+129,5+87, rong 25,3 m.
  const spans=[36,86,129.5,435,129.5,87];
  const total=903;
  _box(g,total,3.2,25.3,0,deckY-1.6,0,conc2);
  _box(g,total,0.7,23,0,deckY+0.35,0,deckCol);
  const roadTex=_canvasTex(1024,128,(x,w,h)=>{
    x.fillStyle=day?'#46515c':'#2c3540';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#d7dee6':'#93a5b8';x.fillRect(0,0,w,13);x.fillRect(0,h-13,w,13);
    x.fillStyle='#facc15';x.fillRect(0,h/2-15,w,5);x.fillRect(0,h/2+10,w,5);
    x.fillStyle='#f8fafc';
    for(let i=0;i<20;i++)for(const yy of[34,h-39])x.fillRect(i*52,yy,30,5);
  },36,1);
  _plane(g,total,23,0,deckY+0.73,0,roadTex).rotation.x=-Math.PI/2;
  // Giai phan cach giua chua mot mat phang day, khong chia hai ben.
  _box(g,total,1.1,2.6,0,deckY+1.1,0,conc);
  for(const sz of[-1,1])
    _beam(g,[-total/2,deckY+1.5,sz*12.45],[total/2,deckY+1.5,sz*12.45],0.09,
      day?'#e2e8f0':'#38bdf8',{emissive:day?0:0x38bdf8,ei:day?0:1.1,noShadow:true});
  const pierX=[-total/2];
  for(const s of spans)pierX.push(pierX[pierX.length-1]+s);
  // Tru phu va mo, tinh khong thong thuyen 50 m duoi mat cau.
  for(let i=0;i<pierX.length;i++){
    if(i===3||i===4)continue;
    const px=pierX[i];
    _box(g,6,deckY,17,px,deckY/2-1.5,0,conc2);
    _box(g,10,2.4,21,px,deckY-3.6,0,conc);
    _box(g,13,3,23,px,-1.2,0,conc2,{noShadow:true});
  }
  // Hai thap don cot giua, dinh 137,5 m tren mat nuoc.
  const towerTop=137.5;
  const led=['#00bbf9','#7b2ff7','#f15bb5','#ffb703','#00f5d4','#ef476f','#4361ee'];
  for(const ti of[3,4]){
    const tx=pierX[ti];
    _box(g,17,4,21,tx,1,0,conc2,{noShadow:true});
    _box(g,9,deckY,7.5,tx,deckY/2,0,conc);
    const shaft=_box(g,6.4,towerTop-deckY,4.6,tx,(towerTop+deckY)/2,0,conc,
      {emissive:day?0:0x35507a,ei:day?0:0.5});
    shaft.scale.x=1;
    _box(g,7.6,3,5.6,tx,towerTop-1,0,conc2,
      {emissive:day?0:0x7b2ff7,ei:day?0:0.9});
    _sph(g,1.1,tx,towerTop+1.2,0,day?'#fff3d6':'#ff5d8f',
      {emissive:0xff2e88,ei:day?0.3:2.6,noShadow:true});
    // Day vang mot mat phang giua, neo doc giai phan cach.
    const fans=[[-1,ti===3?215:215],[1,ti===3?215:215]];
    for(const[dir]of fans){
      for(let i=1;i<=14;i++){
        const reach=18+i*14.2;
        const ax=tx+dir*reach;
        if(ax<-total/2+6||ax>total/2-6)continue;
        const ay=deckY+66+i*1.32;
        const col=day?cable:led[i%led.length];
        _beam(g,[tx,ay,0],[ax,deckY+1.4,0],0.17,col,
          {emissive:day?0x8d9db0:parseInt(led[i%led.length].slice(1),16),
           ei:day?0.12:1.25,noShadow:true});
        _sph(g,0.42,ax,deckY+1.7,0,col,
          {emissive:day?0:parseInt(led[i%led.length].slice(1),16),
           ei:day?0:1.6,noShadow:true});
      }
    }
  }
  // Den doc hai le de dem doc duoc mat cau tu xa.
  for(let x=-420;x<=420;x+=60)for(const sz of[-1,1]){
    _cyl(g,0.1,7,x,deckY+3.5,sz*11.6,'#334155',{seg:8});
    _sph(g,0.45,x,deckY+7.4,sz*11.6,day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.3,noShadow:true});
  }
}

function buildHoangVanThu(){
  // +x ve phia bac khoang 355 do la ban: rotation.y = 90-355 = 95 do.
  const g=new THREE.Group();g.rotation.y=1.658;sceneRef.add(g);
  const white=day?'#f4f7fa':'#dbe7f2', conc=day?'#cbd5e1':'#93a5b8',
        conc2=day?'#9fb0c0':'#6d7f92', deckCol=day?'#59636e':'#333c47';
  const deckY=27;
  // Cau chinh 290 m rong 33,5 m, tinh khong 25 m tren mat nuoc.
  _box(g,290,2.2,33.5,0,deckY-1.1,0,conc);
  _box(g,290,0.6,31,0,deckY+0.3,0,deckCol);
  const roadTex=_canvasTex(1024,160,(x,w,h)=>{
    x.fillStyle=day?'#46515c':'#2c3540';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#d7dee6':'#93a5b8';x.fillRect(0,0,w,16);x.fillRect(0,h-16,w,16);
    x.fillStyle='#f8fafc';
    for(let i=0;i<20;i++)for(const yy of[42,72,h-77,h-47])
      x.fillRect(i*52,yy,30,5);
    x.fillStyle='#facc15';x.fillRect(0,h/2-3,w,6);
  },14,1);
  _plane(g,290,31,0,deckY+0.63,0,roadTex).rotation.x=-Math.PI/2;
  _box(g,290,1,3.4,0,deckY+0.9,0,white);
  for(const sz of[-1,1])
    _beam(g,[-145,deckY+1.5,sz*16.55],[145,deckY+1.5,sz*16.55],0.1,
      day?'#e2e8f0':'#00f5d4',{emissive:day?0:0x00c2a8,ei:day?0:1.2,noShadow:true});
  // Tru chinh hai than 5x10 m o hai dau nhip 200 m.
  for(const px of[-100,100,-145,145]){
    for(const sz of[-1,1])_box(g,5,deckY,10,px,deckY/2-1,sz*8.5,conc);
    _box(g,8,2.6,31,px,deckY-3.2,0,conc);
    _box(g,11,3,34,px,-1.2,0,conc2,{noShadow:true});
  }
  const led=['#00bbf9','#4361ee','#7b2ff7','#f15bb5','#ffb703','#00f5d4'];
  // Vom chinh 200 m: dinh cao 27 m tren mat cau, chan vom 23 m duoi mat cau.
  const archY=(x0,span,rise,spring,t)=>spring+rise*(1-Math.pow(2*t-1,2));
  const drawArch=(x0,span,rise,spring,r,ribZ)=>{
    for(const sz of[-1,1]){
      const pts=[];
      for(let i=0;i<=24;i++){
        const t=i/24;
        pts.push([x0+t*span,archY(x0,span,rise,spring,t),
          sz*ribZ*(1-0.42*Math.sin(Math.PI*t))]);
      }
      _tube(g,pts,r,white,
        {seg:72,emissive:day?0x5d6d7e:0x2a7fff,ei:day?0.08:0.85,
         metal:0.35,rough:0.4});
    }
  };
  drawArch(-100,200,50,deckY-23,1.7,3.1);
  // Hai vom bien 45 m, duong ten 17 m, thap hon de doc hinh canh chim.
  drawArch(-145,45,17,deckY-8,1.2,3.4);
  drawArch(100,45,17,deckY-8,1.2,3.4);
  // Thanh ngang noi hai suon vom chinh.
  for(let i=2;i<12;i++){
    const t=i/12,x=-100+t*200,y=archY(-100,200,50,deckY-23,t);
    const z=3.1*(1-0.42*Math.sin(Math.PI*t));
    _beam(g,[x,y,-z],[x,y,z],0.42,white,
      {emissive:day?0:0x2a7fff,ei:day?0:0.7});
  }
  // Day treo xoe ra hai le cau, cach nhau 5 m o that nen lay 10 m cho nhe.
  for(let x=-90;x<=90;x+=10){
    const t=(x+100)/200,y=archY(-100,200,50,deckY-23,t);
    if(y<deckY+2)continue;
    const z=3.1*(1-0.42*Math.sin(Math.PI*t));
    const col=day?'#dbe7f2':led[Math.abs(x/10)%led.length];
    for(const sz of[-1,1])
      _beam(g,[x,y,sz*z],[x,deckY+0.8,sz*15.2],0.11,col,
        {emissive:day?0x8d9db0:parseInt(led[Math.abs(x/10)%led.length].slice(1),16),
         ei:day?0.1:1.3,noShadow:true});
  }
  for(const x0 of[-145,100])for(let i=1;i<5;i++){
    const x=x0+i*9,t=i/5,y=archY(x0,45,17,deckY-8,t);
    if(y<deckY+1.5)continue;
    for(const sz of[-1,1])
      _beam(g,[x,y,sz*3],[x,deckY+0.8,sz*15.2],0.1,day?'#dbe7f2':'#00f5d4',
        {emissive:day?0:0x00c2a8,ei:day?0:1.1,noShadow:true});
  }
  // Cau dan bac thang dan xuong, nam tach hai nhanh cong vong xoay.
  const approach=(pts,width)=>{
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i],b=pts[i+1];
      const len=Math.hypot(b[0]-a[0],b[2]-a[2]);
      const seg=_box(g,len+2,1.8,width,(a[0]+b[0])/2,(a[1]+b[1])/2-0.9,
        (a[2]+b[2])/2,conc);
      seg.rotation.y=-Math.atan2(b[2]-a[2],b[0]-a[0]);
      seg.rotation.z=Math.atan2(b[1]-a[1],len);
      const top=_box(g,len+2,0.45,width-2,(a[0]+b[0])/2,(a[1]+b[1])/2+0.2,
        (a[2]+b[2])/2,deckCol);
      top.rotation.y=seg.rotation.y;top.rotation.z=seg.rotation.z;
    }
    for(let i=1;i<pts.length-1;i+=2){
      const p=pts[i];
      if(p[1]<5)continue;
      _box(g,4,p[1],width*0.55,p[0],p[1]/2-1,p[2],conc2);
    }
  };
  const north=[];
  for(let i=0;i<=10;i++){
    const t=i/10;
    north.push([145+t*620,deckY*(1-t*t)+1.5,Math.sin(t*1.1)*14]);
  }
  approach(north,25);
  for(const sz of[-1,1]){
    const south=[];
    for(let i=0;i<=10;i++){
      const t=i/10;
      south.push([-145-t*430,deckY*(1-t*t)+1.5,
        sz*(8+Math.sin(t*Math.PI*0.72)*72)]);
    }
    approach(south,12.8);
  }
  // Den doc cau chinh de dem duoc duong cong mat cau.
  for(let x=-140;x<=140;x+=35)for(const sz of[-1,1]){
    _cyl(g,0.1,7,x,deckY+3.5,sz*15.6,'#334155',{seg:8});
    _sph(g,0.45,x,deckY+7.4,sz*15.6,day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.3,noShadow:true});
  }
}

// Bon dia danh: mat tien cuc bo huong +z, kich thuoc met that, xoay theo huong that.

function buildBaiDinh(){
  // Mat chinh huong dong-dong nam ve phia ho nen xoay +z ve khoang 100 do la ban.
  const g=new THREE.Group();g.rotation.y=1.396;sceneRef.add(g);
  const wood=day?'#8a4a22':'#6e3a1c', wood2=day?'#a85f2c':'#7d4520',
        tile=day?'#7a2f1a':'#5d2413', tile2=day?'#9c4423':'#74301a',
        stone=day?'#cfc4a8':'#8d94a0', bronze=day?'#b07a2e':'#d99a35',
        gold=day?'#f2b705':'#ffd166', court=day?'#e6dbc2':'#453d58',
        grass=day?'#2fa84f':'#0b7a5c';
  _box(g,64,0.4,58,0,0.2,6,grass,{noShadow:true});
  _box(g,40,0.55,44,0,0.28,4,court,{noShadow:true});
  for(const x of[-16,16])for(const z of[20,2,-14])_lamp(g,x,z,5.5);
  // San da bat giac de thap tach khoi mat san khi nhin tu tren.
  const base=_cyl(g,10.6,1.0,0,0.5,0,stone,{seg:8});base.rotation.y=Math.PI/8;
  const base2=_cyl(g,9.3,0.7,0,1.3,0,day?'#ddd2b8':'#9aa3ae',{seg:8});
  base2.rotation.y=Math.PI/8;
  for(let i=0;i<5;i++)_box(g,7-i*0.5,0.34,1.5,0,0.17+i*0.34,12.4-i*1.15,stone);
  // Trong dong o tam tang tret, chuong treo tren cao de ca hai cung doc duoc.
  _cyl(g,2.9,0.8,0,2.0,0,stone,{seg:24});
  _cyl(g,2.45,1.15,0,2.95,0,bronze,{seg:28,metal:0.55,rough:0.38,
    emissive:day?0:0x8a5a00,ei:day?0:0.45});
  _cyl(g,2.15,0.35,0,3.68,0,gold,{seg:28,metal:0.5,rough:0.35,
    emissive:0xffb703,ei:day?0.18:0.9});
  // Chuong cao 5,5 m treo giua thap, mieng chuong loe de nhan dien tu xa.
  const bell=_cyl(g,1.85,5.5,0,10.6,0,bronze,
    {seg:28,r2:1.25,metal:0.6,rough:0.34,emissive:day?0:0x9a6200,ei:day?0:0.6});
  bell.scale.set(1,1,1);
  const lip=_cyl(g,2.0,0.55,0,7.95,0,gold,{seg:28,r2:1.85,metal:0.55,rough:0.32,
    emissive:0xffb703,ei:day?0.2:1.0});
  _sph(g,0.75,0,13.75,0,bronze,{sy:0.8,metal:0.55,rough:0.35});
  _box(g,7.5,0.7,0.9,0,14.35,0,wood);
  _box(g,0.9,0.7,7.5,0,14.35,0,wood);
  // Ba tang mai bat giac thu hep dan, duong kinh tang duoi 17 m, dinh bup sen toi 22 m.
  const tiers=[
    {r:8.5,y0:1.65,y1:7.0,roofR:9.6,roofY:8.15},
    {r:6.7,y0:7.0,y1:11.6,roofR:7.7,roofY:12.65},
    {r:4.9,y0:11.6,y1:15.4,roofR:5.8,roofY:16.35}
  ];
  for(const t of tiers){
    // Cot quanh chu vi giu dang mo, khong dung tuong dac che chuong.
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8+Math.PI/16;
      const main=k%2===0;
      _cyl(g,main?0.42:0.34,t.y1-t.y0,Math.sin(a)*t.r,(t.y0+t.y1)/2,
        Math.cos(a)*t.r,main?wood:wood2,{seg:10});
    }
    // Dam vong noi dau cot de mai khong troi khoi than thap.
    const ring=_cyl(g,t.r+0.28,0.55,0,t.y1-0.1,0,wood2,{seg:8,r2:t.r+0.28});
    ring.rotation.y=Math.PI/8;
    const inner=_cyl(g,t.r-0.55,0.5,0,t.y1-0.12,0,day?'#5d3418':'#ffd166',
      {seg:8,r2:t.r-0.55,emissive:day?0:0xffb703,ei:day?0:0.85});
    inner.rotation.y=Math.PI/8;
    // Mai chong diem: non bat giac phang kem dau dao cong o tam goc.
    const roof=_cone(g,t.roofR,2.3,0,t.roofY,0,tile,
      {seg:8,emissive:day?0:0x7a2f1a,ei:day?0:0.5});
    roof.rotation.y=Math.PI/8;
    const eave=_cyl(g,t.roofR+0.18,0.34,0,t.roofY-1.12,0,tile2,
      {seg:8,r2:t.roofR-0.75,emissive:day?0:0xff8c42,ei:day?0:0.55});
    eave.rotation.y=Math.PI/8;
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4+Math.PI/8;
      const tip=_cone(g,0.34,1.65,Math.sin(a)*(t.roofR+0.05),t.roofY-0.62,
        Math.cos(a)*(t.roofR+0.05),tile2,{seg:8,
        emissive:day?0:0xff8c42,ei:day?0:0.6});
      tip.rotation.z=-Math.sin(a)*0.55;tip.rotation.x=Math.cos(a)*0.55;
    }
    // Lan can tang tren de doc duoc tang khi nhin nghieng.
    if(t.r<8.5){
      const rail=_cyl(g,t.r+0.55,0.16,0,t.y0+0.95,0,gold,
        {seg:8,r2:t.r+0.55,emissive:0xffb703,ei:day?0.15:1.1});
      rail.rotation.y=Math.PI/8;
    }
  }
  // Bup sen tren dinh la diem ket thuc silhouette.
  _cyl(g,1.55,0.9,0,17.85,0,wood2,{seg:8}).rotation.y=Math.PI/8;
  _sph(g,1.05,0,19.35,0,gold,{sy:1.55,metal:0.45,rough:0.3,
    emissive:0xffb703,ei:day?0.3:1.7});
  _cone(g,0.42,1.5,0,21.25,0,gold,{seg:12,metal:0.45,rough:0.3,
    emissive:0xffb703,ei:day?0.3:1.6});
  // Den long hai ben loi vao dan mat ve mat chinh.
  for(const sx of[-1,1]){
    _cyl(g,0.22,4.4,sx*6.5,2.2,14.5,wood,{seg:8});
    _sph(g,0.72,sx*6.5,4.85,14.5,day?'#e63946':'#ff5964',
      {sy:1.2,emissive:0xda251d,ei:day?0.25:1.8});
    _cone(g,0.95,0.7,sx*6.5,5.85,14.5,tile,{seg:8});
  }
  for(const[tx,tz,s]of[[-24,14,1.15],[24,12,1],[-25,-12,1.25],[25,-13,1.1]]){
    _cyl(g,0.28*s,4.2*s,tx,2.1*s,tz,'#5d4030',{seg:8});
    _sph(g,3.2*s,tx,6.0*s,tz,day?'#1e9e57':'#0b7a5c',{sy:0.78});
    _sph(g,2.2*s,tx+1.6*s,5.0*s,tz+0.8*s,day?'#35c759':'#12a150',{sy:0.75});
  }
}

function buildNhaThoSaPa(){
  // Mat tien huong dong nen xoay +z ve dong, than nha keo ve phia tay.
  const g=new THREE.Group();g.rotation.y=Math.PI/2;sceneRef.add(g);
  const stone=day?'#9aa0a3':'#7d8590', stone2=day?'#7e868c':'#5d6570',
        trim=day?'#d8d2c4':'#a99f88', tile=day?'#b33a26':'#8a2c1e',
        tile2=day?'#8f2a1a':'#6e2115', wood=day?'#5d3a22':'#3f2817',
        plaza=day?'#ddd6c4':'#453d58', grass=day?'#2fa84f':'#0b7a5c';
  _box(g,58,0.4,86,0,0.2,8,grass,{noShadow:true});
  _box(g,42,0.55,40,0,0.28,34,plaza,{noShadow:true});
  _box(g,13,0.6,58,0,0.3,20,day?'#cbbfa4':'#554a6b',{noShadow:true});
  for(const x of[-14,14])for(const z of[42,26,8])_lamp(g,x,z,5.5);
  // Van da deo tren tuong de phan biet khoi nha trang thuong.
  const stoneTex=_canvasTex(512,512,(x,w,h)=>{
    x.fillStyle=stone;x.fillRect(0,0,w,h);
    for(let r=0;r<10;r++)for(let c=0;c<6;c++){
      const px=c*86+(r%2)*42-20,py=r*52;
      x.fillStyle=(r+c)%3?'rgba(255,255,255,.13)':'rgba(40,50,60,.16)';
      x.fillRect(px+3,py+3,80,46);
      x.strokeStyle='rgba(55,60,58,.55)';x.lineWidth=3;
      x.strokeRect(px+3,py+3,80,46);
    }
    x.fillStyle='rgba(70,130,80,.20)';
    for(let i=0;i<34;i++)x.fillRect((i*97)%w,(i*61)%h,36,13);
  },3,1.4);
  const glow={emissive:day?0:0xffb703,ei:day?0:0.75};
  // Cua so nhon kinh mau la dau hieu Gothic doc duoc ca ngay lan dem.
  const winTex=(cols)=>_canvasTex(512,320,(x,w,h)=>{
    x.fillStyle=stone;x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(55,60,58,.45)';x.lineWidth=3;
    for(let r=0;r<7;r++){x.beginPath();x.moveTo(0,r*48);x.lineTo(w,r*48);x.stroke();}
    const colsArr=['#e63946','#ffb703','#118ab2','#06d6a0','#7b2ff7','#f15bb5'];
    const cw=w/cols;
    for(let i=0;i<cols;i++){
      const cx=i*cw+cw/2,aw=Math.min(62,cw*0.52),top=42,bot=h-26;
      x.fillStyle=trim;x.beginPath();
      x.moveTo(cx-aw/2-8,bot);x.lineTo(cx-aw/2-8,top+aw*0.6);
      x.quadraticCurveTo(cx-aw/2-8,top+10,cx,top-16);
      x.quadraticCurveTo(cx+aw/2+8,top+10,cx+aw/2+8,top+aw*0.6);
      x.lineTo(cx+aw/2+8,bot);x.closePath();x.fill();
      x.fillStyle=day?'#29465e':colsArr[i%colsArr.length];x.beginPath();
      x.moveTo(cx-aw/2,bot);x.lineTo(cx-aw/2,top+aw*0.6);
      x.quadraticCurveTo(cx-aw/2,top+16,cx,top);
      x.quadraticCurveTo(cx+aw/2,top+16,cx+aw/2,top+aw*0.6);
      x.lineTo(cx+aw/2,bot);x.closePath();x.fill();
      if(!day){x.fillStyle='rgba(255,255,255,.35)';
        x.fillRect(cx-aw/4,top+54,aw/5,bot-top-80);}
      x.strokeStyle='rgba(30,30,30,.65)';x.lineWidth=4;
      x.beginPath();x.moveTo(cx,top+8);x.lineTo(cx,bot);x.stroke();
    }
  });
  // Than nha dai 39 m: thap o dau +z, long nha keo ve -z, ngang chu thap o cuoi.
  _box(g,15,1.0,42,0,0.5,-1,stone2);
  _box(g,10.5,7.0,31,0,4.5,-2,stone);
  for(const sx of[-1,1])
    _plane(g,31,7.0,sx*5.31,4.5,-2,winTex(6),{ry:sx*Math.PI/2,...glow});
  _gable(g,12.6,5.2,33,0,10.6,-2,tile,
    {emissive:day?0:0x8a2c1e,ei:day?0:0.4});
  _box(g,0.7,0.55,33,0,13.35,-2,tile2);
  // Canh ngang chu thap rong hon long nha de mat bang khong thanh hop dai.
  _box(g,20,7.4,8.5,0,4.7,-11,stone);
  for(const sx of[-1,1]){
    _plane(g,8.5,7.4,sx*10.06,4.7,-11,winTex(2),{ry:sx*Math.PI/2,...glow});
    _plane(g,9.5,7.4,sx*5.25,4.7,-6.69,winTex(2),glow);
  }
  _gable(g,9.8,4.8,22,0,10.8,-11,tile,{ry:Math.PI/2,
    emissive:day?0:0x8a2c1e,ei:day?0:0.4});
  // Dau hau phia sau kheo tron nua luc giac.
  const apse=_cyl(g,5.25,7.0,0,4.5,-15.8,stone,{seg:6});
  apse.rotation.y=Math.PI/6;
  const apseRoof=_cone(g,6.1,4.4,0,10.2,-15.8,tile,{seg:6});
  apseRoof.rotation.y=Math.PI/6;
  // Tru chong luc day o hai ben long nha tao nhip dung Gothic.
  for(const sx of[-1,1])for(let i=0;i<4;i++){
    const z=8.5-i*5.4;
    _box(g,0.95,7.6,1.15,sx*5.75,4.3,z,stone2);
    _cone(g,0.78,1.7,sx*5.75,8.95,z,tile2,{seg:4,ry:Math.PI/4});
  }
  // Thap chuong vuong cao 20 m tinh ca thanh gia, mat tien o dau +z.
  _box(g,7.4,1.2,7.4,0,0.6,14.8,stone2);
  _box(g,6.4,13.2,6.4,0,7.6,14.8,stone);
  _plane(g,6.4,13.2,0,7.6,18.06,_canvasTex(384,768,(x,w,h)=>{
    x.fillStyle=stone;x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(55,60,58,.5)';x.lineWidth=3;
    for(let r=0;r<16;r++){x.beginPath();x.moveTo(0,r*48);x.lineTo(w,r*48);x.stroke();}
    x.fillStyle=trim;x.fillRect(28,300,w-56,14);x.fillRect(28,540,w-56,14);
    const arch=(cx,top,aw,ah,col)=>{
      x.fillStyle=trim;x.beginPath();
      x.moveTo(cx-aw/2-9,top+ah);x.lineTo(cx-aw/2-9,top+aw*0.6);
      x.quadraticCurveTo(cx-aw/2-9,top+8,cx,top-18);
      x.quadraticCurveTo(cx+aw/2+9,top+8,cx+aw/2+9,top+aw*0.6);
      x.lineTo(cx+aw/2+9,top+ah);x.closePath();x.fill();
      x.fillStyle=col;x.beginPath();
      x.moveTo(cx-aw/2,top+ah);x.lineTo(cx-aw/2,top+aw*0.6);
      x.quadraticCurveTo(cx-aw/2,top+16,cx,top);
      x.quadraticCurveTo(cx+aw/2,top+16,cx+aw/2,top+aw*0.6);
      x.lineTo(cx+aw/2,top+ah);x.closePath();x.fill();
    };
    arch(w/2,560,150,190,day?'#2e2118':'#ffd166');
    arch(w/2,330,96,170,day?'#29465e':'#ffb703');
    arch(w/2-72,86,86,190,day?'#1e2c38':'#ffd166');
    arch(w/2+72,86,86,190,day?'#1e2c38':'#ffd166');
    x.fillStyle=day?'#e63946':'#ff5964';
    x.beginPath();x.arc(w/2,470,34,0,7);x.fill();
    x.strokeStyle=trim;x.lineWidth=8;x.stroke();
  }),glow);
  for(const sx of[-1,1])
    _plane(g,6.4,13.2,sx*3.26,7.6,14.8,winTex(2),{ry:sx*Math.PI/2,...glow});
  for(const y of[5.2,9.6,14.2])_box(g,7.1,0.55,7.1,0,y,14.8,trim);
  // Bon thap con o goc thap chinh giu dang chom nhon dac trung.
  for(const sx of[-1,1])for(const sz of[-1,1]){
    _cyl(g,0.55,3.4,sx*3.15,15.4,14.8+sz*3.15,stone2,{seg:8});
    _cone(g,0.85,2.1,sx*3.15,18.1,14.8+sz*3.15,tile2,{seg:8});
  }
  const spire=_cone(g,4.65,4.6,0,16.5,14.8,tile,{seg:4,ry:Math.PI/4,
    emissive:day?0:0x8a2c1e,ei:day?0:0.45});
  spire.scale.set(1,1,1);
  // Thanh gia tren dinh va hai dau canh ngang cao 14 m.
  const cross=(x,y,z,s)=>{
    _box(g,0.22*s,2.2*s,0.22*s,x,y,z,day?'#f4f1e8':'#ffd166',
      {emissive:0xffb703,ei:day?0.15:1.5});
    _box(g,1.35*s,0.22*s,0.22*s,x,y+0.35*s,z,day?'#f4f1e8':'#ffd166',
      {emissive:0xffb703,ei:day?0.15:1.5});
  };
  cross(0,19.35,14.8,0.62);
  for(const sx of[-1,1])cross(sx*10.6,13.55,-11,0.55);
  cross(0,13.15,-15.8,0.5);
  // Bac tam cap va cua go o chan thap dan vao san truoc.
  for(let i=0;i<5;i++)_box(g,6.5-i*0.45,0.32,1.35,0,0.16+i*0.32,21.6-i*1.05,stone2);
  _plane(g,2.7,3.6,0,2.55,18.14,_archTex(wood,day?'#1c1108':'#ffd166',1),glow);
  // Thong va hang rao da quanh san de nha tho khong dung tro tren plaza.
  for(const[tx,tz,s]of[[-18,16,1.15],[18,14,1],[-19,-8,1.25],[19,-10,1.1],
      [-16,-24,1],[16,-24,1.15]]){
    _cyl(g,0.24*s,3.6*s,tx,1.8*s,tz,'#5d4030',{seg:8});
    _cone(g,2.35*s,6.4*s,tx,6.4*s,tz,day?'#147a4d':'#0b6e4f',{seg:10});
    _cone(g,1.65*s,4.6*s,tx,9.0*s,tz,day?'#1e9e57':'#0da678',{seg:10});
  }
  for(const sx of[-1,1]){
    _box(g,0.55,1.05,52,sx*15.5,0.55,8,stone2);
    _box(g,0.75,0.28,52,sx*15.5,1.2,8,trim);
  }
}

function buildHuuNghi(){
  // Mat tien huong nam ve phia Viet Nam, truc duong di bac-dong bac qua cong.
  const g=new THREE.Group();g.rotation.y=-0.35;sceneRef.add(g);
  const glass=day?'#1d7fb8':'#0e5e8c', glass2=day?'#7fd4e8':'#38bdf8',
        red=day?'#c22e22':'#9c1f18', red2=day?'#e63946':'#c22e22',
        conc=day?'#e8e2d4':'#b9b0a0', conc2=day?'#c9c0aa':'#8d94a0',
        gold=day?'#f2b705':'#ffd166', road=day?'#46515c':'#2c3540',
        plaza=day?'#ddd6c4':'#453d58', grass=day?'#2fa84f':'#0b7a5c';
  _box(g,110,0.4,96,0,0.2,0,grass,{noShadow:true});
  _box(g,84,0.55,52,0,0.28,34,plaza,{noShadow:true});
  _box(g,26,0.62,110,0,0.31,0,road,{noShadow:true});
  // Vach lan duong qua cong de thay duong thong suot duoi toa nha.
  for(const x of[-8.7,-4.35,0,4.35,8.7])
    _box(g,0.32,0.08,104,x,0.66,0,day?'#f8fafc':'#dbeafe',{noShadow:true});
  for(const x of[-20,20])for(const z of[44,24,-26])_lamp(g,x,z,7);
  // Mat kinh lon la than cong, chu vang va quoc huy o tam mat tien.
  const facadeTex=_canvasTex(1024,384,(x,w,h)=>{
    const grad=x.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,glass2);grad.addColorStop(0.55,glass);
    grad.addColorStop(1,day?'#155e86':'#0a4a6e');
    x.fillStyle=grad;x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=3;
    for(let i=0;i<=16;i++){x.beginPath();x.moveTo(i*w/16,0);x.lineTo(i*w/16,h);x.stroke();}
    for(let r=0;r<=4;r++){x.beginPath();x.moveTo(0,r*h/4);x.lineTo(w,r*h/4);x.stroke();}
    x.fillStyle='rgba(255,255,255,.20)';
    x.beginPath();x.moveTo(90,h);x.lineTo(330,0);x.lineTo(470,0);x.lineTo(230,h);x.fill();
    x.beginPath();x.moveTo(620,h);x.lineTo(820,0);x.lineTo(900,0);x.lineTo(700,h);x.fill();
    if(!day){x.fillStyle='rgba(255,209,102,.55)';
      for(let i=0;i<18;i++)x.fillRect(40+(i*173)%(w-110),42+(i*79)%(h-90),58,34);}
  });
  const signTex=_canvasTex(1024,320,(x,w,h)=>{
    x.clearRect(0,0,w,h);
    x.fillStyle=gold;x.beginPath();x.arc(w/2,62,46,0,7);x.fill();
    x.fillStyle=red;x.beginPath();x.arc(w/2,62,36,0,7);x.fill();
    x.fillStyle=gold;x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?13:30;
      const px=w/2+Math.cos(a)*r,py=62+Math.sin(a)*r;
      i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();
    x.textAlign='center';x.fillStyle=gold;
    x.font='bold 43px Arial,sans-serif';
    x.fillText('NƯỚC CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',w/2,158);
    x.font='bold 58px Arial,sans-serif';
    x.fillText('CỬA KHẨU QUỐC TẾ HỮU NGHỊ',w/2,238);
  });
  const glow={emissive:day?0x155e86:0x38bdf8,ei:day?0.12:0.75};
  // Hai khoi ben cham dat, khoang giua nang tren tru de xe qua duoi.
  for(const sx of[-1,1]){
    _box(g,19,15.5,14,sx*22.5,7.75,0,conc);
    _plane(g,19,15.5,sx*22.5,7.75,7.06,facadeTex,glow);
    _plane(g,19,15.5,sx*22.5,7.75,-7.06,facadeTex,{ry:Math.PI,...glow});
    _plane(g,14,15.5,sx*32.06,7.75,0,facadeTex,{ry:sx*Math.PI/2,...glow});
    _box(g,20.2,0.8,15.2,sx*22.5,15.85,0,conc2);
    // Tru day o me khoang thong xe giu cam giac cong nang tren duong.
    _box(g,3.2,8.2,13,sx*12.2,4.1,0,conc);
    _box(g,3.8,0.7,14,sx*12.2,8.45,0,red);
  }
  _box(g,64,8.6,14,0,12.1,0,glass);
  _plane(g,64,8.6,0,12.1,7.06,facadeTex,glow);
  _plane(g,64,8.6,0,12.1,-7.06,facadeTex,{ry:Math.PI,...glow});
  _box(g,64.6,0.75,14.6,0,7.65,0,red);
  _box(g,64.6,0.75,14.6,0,16.65,0,conc);
  const sign=_plane(g,46,14.4,0,13.4,7.22,signTex,
    {emissive:day?0:0xffb703,ei:day?0:0.95});
  sign.material.transparent=true;
  const signBack=_plane(g,46,14.4,0,13.4,-7.22,signTex,
    {ry:Math.PI,emissive:day?0:0xffb703,ei:day?0:0.95});
  signBack.material.transparent=true;
  // Mai do goc nhon o giua va hai canh thap dan la silhouette nhan dien.
  _gable(g,38,5.4,16.5,0,19.35,0,red,
    {emissive:day?0:0xc22e22,ei:day?0:0.55});
  for(const sx of[-1,1]){
    _gable(g,27,3.4,16,sx*21.5,18.15,0,red2,
      {emissive:day?0:0xc22e22,ei:day?0:0.45});
    const wing=_cone(g,1.0,4.2,sx*33.2,18.6,0,red,{seg:4,ry:Math.PI/4});
    wing.rotation.z=-sx*0.5;
  }
  _box(g,1.0,0.6,16.8,0,21.85,0,gold,
    {emissive:0xffb703,ei:day?0.2:1.3});
  // Bot kiem soat va barie duoi cong cho thay dung chuc nang cua khau.
  _box(g,3.2,3.1,3.2,0,2.15,10,day?'#f2b705':'#d99a35');
  _box(g,3.8,0.4,3.8,0,3.9,10,red);
  _plane(g,3.0,1.7,0,2.5,11.66,_archTex(day?'#f2b705':'#d99a35',
    day?'#29465e':'#ffd166',2),{emissive:day?0:0xffb703,ei:day?0:0.7});
  for(const sx of[-1,1]){
    const arm=_box(g,9.5,0.32,0.32,sx*6.2,1.25,14.5,day?'#f8fafc':'#ffd166',
      {emissive:day?0:0xffb703,ei:day?0:0.8});
    arm.rotation.y=sx*0.06;
    for(let i=0;i<5;i++)_box(g,1.15,0.36,0.36,sx*(2.6+i*1.9),1.25,14.5,red);
    _box(g,0.8,1.25,0.8,sx*11.2,0.62,14.5,conc2);
  }
  // Cot moc va cot Km0 o san truoc, nho dung ti le de khong tranh cong.
  _box(g,1.5,2.6,1.5,17.5,1.3,24,conc);
  _cone(g,1.25,0.9,17.5,3.05,24,red,{seg:4,ry:Math.PI/4});
  _plane(g,1.3,1.9,17.5,1.55,24.79,_canvasTex(128,192,(x,w,h)=>{
    x.fillStyle=conc;x.fillRect(0,0,w,h);x.fillStyle=red;
    x.beginPath();x.arc(w/2,48,30,0,7);x.fill();
    x.fillStyle=gold;x.textAlign='center';x.font='bold 34px Arial';
    x.fillText('★',w/2,62);x.fillStyle='#333';x.font='bold 38px Arial';
    x.fillText('1116',w/2,138);
  }),{emissive:day?0:0xffb703,ei:day?0:0.5});
  _cyl(g,0.32,2.2,-17.5,1.1,24,conc,{seg:12});
  _sph(g,0.62,-17.5,2.65,24,gold,{emissive:0xffb703,ei:day?0.25:1.4});
  _plane(g,1.15,0.8,-17.5,1.45,24.42,_canvasTex(128,96,(x,w,h)=>{
    x.fillStyle='#f8fafc';x.fillRect(0,0,w,h);x.fillStyle=red;
    x.textAlign='center';x.font='bold 42px Arial';x.fillText('Km 0',w/2,62);
  }));
  // Cot co hai ben san tao truc vao cong.
  const flagTex=_canvasTex(256,170,(x,w,h)=>{
    x.fillStyle='#da251d';x.fillRect(0,0,w,h);x.fillStyle='#ffff00';
    x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?17:42;
      const px=w/2+Math.cos(a)*r,py=h/2+Math.sin(a)*r;
      i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();
  });
  for(const sx of[-1,1])for(let i=0;i<3;i++){
    const fx=sx*(27+i*7);
    _cyl(g,0.11,11,fx,5.5,38,'#cbd5e1',{seg:8});
    const f=_plane(g,3.6,2.4,fx+1.9,9.7,38,flagTex,
      {emissive:day?0:0xda251d,ei:day?0:0.5});
    f.rotation.y=0.25;
  }
  for(const[tx,tz,s]of[[-42,18,1.1],[42,16,1],[-44,-18,1.2],[44,-20,1.05]]){
    _cyl(g,0.28*s,4.4*s,tx,2.2*s,tz,'#5d4030',{seg:8});
    _sph(g,3.4*s,tx,6.3*s,tz,day?'#1e9e57':'#0b7a5c',{sy:0.78});
    _sph(g,2.3*s,tx+1.7*s,5.3*s,tz+0.7*s,day?'#35c759':'#12a150',{sy:0.75});
  }
}

function buildHamRong(){
  // Truc cau bac-nam lech dong: +x ve dau nam khoang 165 do la ban.
  const g=new THREE.Group();g.rotation.y=-1.309;sceneRef.add(g);
  const steel=day?'#5f7a72':'#7d9a92', steel2=day?'#425a54':'#5d7a72',
        rust=day?'#9c5a34':'#7d4526', deckCol=day?'#59636e':'#333c47',
        stone=day?'#a8b0b8':'#667482', water=day?'#0e93b8':'#075e82',
        bank=day?'#2fa84f':'#0b7a5c', hill=day?'#1e8a4d':'#0b6e4f';
  _box(g,330,0.5,260,0,-0.25,0,water,
    {noShadow:true,emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.42,rough:0.3});
  // Hai bo va doi hai dau cau de cau khong noi tren mat nuoc.
  for(const sx of[-1,1]){
    _box(g,105,4.2,260,sx*132,1.2,0,bank,{noShadow:true});
    _box(g,105,0.9,19,sx*132,14.55,0,deckCol,{noShadow:true});
    const h1=_sph(g,34,sx*128,4,-52,hill,{sy:0.52,seg:22});
    h1.scale.x=1.25;
    const h2=_sph(g,27,sx*122,3,58,day?'#35a852':'#0da678',{sy:0.5,seg:22});
    h2.scale.x=1.2;
    for(const[tx,tz]of[[sx*112,-34],[sx*118,34],[sx*140,-20],[sx*142,24]]){
      _cyl(g,0.3,4.6,tx,8.5,tz,'#5d4030',{seg:8});
      _sph(g,3.6,tx,12.4,tz,day?'#1e9e57':'#0b7a5c',{sy:0.8});
    }
  }
  // Mat cau dai 160 m rong 17 m: ray o giua, duong bo hai ben.
  const deckY=15;
  _box(g,160,0.85,17,0,deckY,0,deckCol);
  _box(g,160,0.5,3.6,0,deckY+0.62,0,day?'#6b5844':'#4a3a2c');
  for(const sz of[-1,1]){
    _box(g,160,0.28,6.4,0,deckY+0.55,sz*5.15,day?'#46515c':'#2c3540');
    _box(g,160,0.1,0.32,0,deckY+0.74,sz*5.15,day?'#facc15':'#ffd166',
      {noShadow:true,emissive:day?0:0xffb703,ei:day?0:0.9});
    _beam(g,[-80,deckY+1.35,sz*8.35],[80,deckY+1.35,sz*8.35],0.09,
      day?'#e2e8f0':'#a5d8ff',{emissive:day?0:0x38bdf8,ei:day?0:1.0,noShadow:true});
    _beam(g,[-80,deckY+0.85,sz*8.35],[80,deckY+0.85,sz*8.35],0.07,steel2,
      {noShadow:true});
    for(let x=-78;x<=78;x+=6)
      _box(g,0.14,1.15,0.14,x,deckY+0.95,sz*8.35,steel2,{noShadow:true});
  }
  // Ray va ta vet chay suot cau de doc duoc duong sat o giua.
  for(const sz of[-1,1])
    _beam(g,[-112,deckY+1.02,sz*0.72],[112,deckY+1.02,sz*0.72],0.11,
      day?'#cbd5e1':'#a5d8ff',{metal:0.65,rough:0.3,noShadow:true});
  for(let x=-108;x<=108;x+=3.2)
    _box(g,0.55,0.22,2.5,x,deckY+0.82,0,day?'#5d4030':'#3f2c1e',{noShadow:true});
  // Hai nhip giang thep 80 m, bien tren cong, tru be tong o giua song.
  const trussOpts={metal:0.5,rough:0.42,emissive:day?0:0x0e7a6e,ei:day?0:0.55};
  for(let s=0;s<2;s++){
    const x0=-80+s*80;
    for(const sz of[-1,1]){
      const top=[],bot=[];
      for(let i=0;i<=16;i++){
        const t=i/16,x=x0+t*80,arc=Math.sin(Math.PI*t);
        top.push([x,deckY+1.0+arc*7.2,sz*3.45]);
        bot.push([x,deckY-0.55-arc*1.7,sz*3.45]);
      }
      _tube(g,top,0.42,steel,{seg:64,...trussOpts});
      _tube(g,bot,0.38,steel2,{seg:64,...trussOpts});
      // Den doc bien tren de dem thay hai nhip rieng.
      _tube(g,top.map(p=>[p[0],p[1]+0.52,p[2]]),0.09,
        day?'#e2e8f0':'#00f5d4',
        {seg:64,noShadow:true,emissive:day?0:0x00f5d4,ei:day?0:1.7});
      for(let i=0;i<=10;i++){
        const t=i/10,x=x0+t*80,arc=Math.sin(Math.PI*t);
        const yTop=deckY+1.0+arc*7.2,yBot=deckY-0.55-arc*1.7;
        _beam(g,[x,yBot,sz*3.45],[x,yTop,sz*3.45],0.2,i%3?steel:rust,trussOpts);
        if(i<10){
          const t2=(i+1)/10,x2=x0+t2*80,arc2=Math.sin(Math.PI*t2);
          const yTop2=deckY+1.0+arc2*7.2,yBot2=deckY-0.55-arc2*1.7;
          _beam(g,[x,yBot,sz*3.45],[x2,yTop2,sz*3.45],0.15,steel2,trussOpts);
          _beam(g,[x,yTop,sz*3.45],[x2,yBot2,sz*3.45],0.13,steel,trussOpts);
        }
        // Thanh ngang duoi mat cau noi giang voi me duong bo.
        _beam(g,[x,deckY-0.75,sz*3.45],[x,deckY-0.35,sz*8.2],0.14,steel2);
      }
    }
    // Giang ngang tren ray noi hai thanh giang, chua khoang trong cho tau qua.
    for(let i=1;i<10;i++){
      const t=i/10,x=x0+t*80,arc=Math.sin(Math.PI*t);
      const y=deckY+1.0+arc*7.2;
      if(arc>0.42)_beam(g,[x,y,-3.45],[x,y,3.45],0.17,steel,trussOpts);
    }
  }
  // Tru giua va hai mo cau be tong giu mat cau cao 15 m tren mat nuoc.
  const pier=_cyl(g,5.2,16.5,0,6.6,0,stone,{seg:18});
  pier.scale.set(0.72,1,1.65);
  _box(g,9.5,1.6,19,0,14.15,0,stone);
  _box(g,11,2.2,21,0,-0.7,0,day?'#7d8a96':'#4c5a68');
  const nose=_cone(g,4.6,7,0,3.2,10.8,stone,{seg:14});
  nose.rotation.x=Math.PI/2;nose.scale.y=1;
  const nose2=_cone(g,4.6,7,0,3.2,-10.8,stone,{seg:14});
  nose2.rotation.x=-Math.PI/2;
  for(const sx of[-1,1]){
    _box(g,8,15.5,18.5,sx*82,7.4,0,stone);
    _box(g,10,1.5,20,sx*82,14.6,0,day?'#98a4ae':'#5d6d7e');
  }
  // Den cau o tru giua va giua moi nhip de dem doc duoc truc cau.
  for(const x of[-40,0,40])for(const sz of[-1,1]){
    _cyl(g,0.09,5.0,x,deckY+3.0,sz*7.9,'#334155',{seg:8});
    _sph(g,0.44,x,deckY+5.8,sz*7.9,day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.4,noShadow:true});
  }
}

// Bon dia danh: mat tien/truc cuc bo theo ghi chu tung ham, kich thuoc met that.

function buildHienLuong(){
  // +x ve dau nam khoang 170 do la ban, de nua xanh o bac va nua vang o nam.
  const g=new THREE.Group();g.rotation.y=-1.396;sceneRef.add(g);
  const blue=day?'#1e88e5':'#38bdf8', yellow=day?'#fbc02d':'#ffd54f',
        wood=day?'#8a5a34':'#6e4526', stone=day?'#b0a696':'#7d8590',
        water=day?'#0e93b8':'#075e82', bank=day?'#2fa84f':'#0b7a5c';
  const L=183.65,W=5.5,deckY=6.2,span=L/7;
  // Song chay ngang truc cau; hai bo xanh de cau khong loi tren mat nuoc ban do.
  _box(g,300,0.5,520,0,-0.25,0,water,
    {noShadow:true,emissive:day?0x0077b6:0x00a6c8,ei:day?0.14:0.4,rough:0.3});
  for(const sx of[-1,1]){
    _box(g,150,3.4,520,sx*158,1.2,0,bank,{noShadow:true});
    _box(g,150,0.7,9,sx*158,3.1,0,day?'#e9dfc8':'#453d58',{noShadow:true});
  }
  // Mat van go dung chieu rong phuc dung; van ngang la dau hieu nhan dien gan.
  const plankTex=_canvasTex(512,128,(x,w,h)=>{
    x.fillStyle=wood;x.fillRect(0,0,w,h);
    for(let i=0;i<16;i++){
      x.fillStyle=i%2?'rgba(255,220,170,.16)':'rgba(40,20,5,.18)';
      x.fillRect(i*32,0,30,h);
      x.fillStyle='rgba(30,15,5,.65)';x.fillRect(i*32,0,2,h);
    }
    x.fillStyle='rgba(255,255,255,.20)';x.fillRect(0,8,w,5);x.fillRect(0,h-13,w,5);
  },18,1);
  _box(g,L,0.55,W,0,deckY,0,wood);
  _plane(g,L,W,0,deckY+0.3,0,plankTex).rotation.x=-Math.PI/2;
  // Dam bien hai mau tach ro hai nua; vach trang giua rong hon that de thay o zoom xa.
  for(const sz of[-1,1]){
    _box(g,L/2,1.15,0.32,-L/4,deckY-0.35,sz*(W/2-0.1),blue,
      {emissive:day?0:0x0284c7,ei:day?0:0.55});
    _box(g,L/2,1.15,0.32,L/4,deckY-0.35,sz*(W/2-0.1),yellow,
      {emissive:day?0:0xd97706,ei:day?0:0.55});
  }
  _box(g,0.35,0.14,W,0,deckY+0.36,0,'#ffffff',
    {emissive:day?0:0xffffff,ei:day?0:0.8,noShadow:true});
  // Lan can cao 1,2 m, cot thua de khong nang may yeu.
  for(const sz of[-1,1]){
    for(const half of[-1,1]){
      const col=half<0?blue:yellow;
      const opts={emissive:day?0:(half<0?0x0284c7:0xd97706),ei:day?0:0.7,noShadow:true};
      _beam(g,[half<0?-L/2:0,deckY+1.5,sz*(W/2-0.18)],
        [half<0?0:L/2,deckY+1.5,sz*(W/2-0.18)],0.09,col,opts);
      _beam(g,[half<0?-L/2:0,deckY+0.95,sz*(W/2-0.18)],
        [half<0?0:L/2,deckY+0.95,sz*(W/2-0.18)],0.055,col,opts);
    }
    for(let i=0;i<=28;i++){
      const x=-L/2+i*L/28;
      _box(g,0.14,1.2,0.14,x,deckY+0.9,sz*(W/2-0.18),x<0?blue:yellow);
    }
  }
  // Sau tru giua song cho bay nhip, kem dam ngang duoi mat cau.
  for(let i=1;i<7;i++){
    const x=-L/2+i*span;
    for(const sz of[-1,1])_cyl(g,1.05,6.4,x,2.4,sz*1.7,stone,{seg:14});
    _box(g,2.6,1.0,6.4,x,5.35,0,stone);
    _box(g,4.2,1.1,7.6,x,-0.35,0,day?'#7d8a96':'#4c5a68');
  }
  for(const sx of[-1,1])_box(g,7,6.6,9,sx*(L/2+2),2.8,0,stone);
  // Cot co bo bac cao 38,6 m la diem nhan dien cua cum di tich.
  const fx=-L/2-24,fz=-17;
  _box(g,13,2.2,13,fx,3.6,fz,stone);
  _box(g,9,2.0,9,fx,5.6,fz,day?'#d8cdb4':'#a99f88');
  _cyl(g,0.32,38.6,fx,6.6+19.3,fz,day?'#e2e8f0':'#cbd5e1',
    {seg:10,metal:0.55,rough:0.35});
  const flagTex=_canvasTex(256,112,(x,w,h)=>{
    x.fillStyle='#da251d';x.fillRect(0,0,w,h);x.fillStyle='#ffff00';
    x.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?17:42;
      const px=w/2+Math.cos(a)*r,py=h/2+Math.sin(a)*r;
      i?x.lineTo(px,py):x.moveTo(px,py);}
    x.closePath();x.fill();
  });
  const flag=_plane(g,9.6,4.0,fx+4.9,6.6+38.6-2.4,fz,flagTex,
    {emissive:day?0:0xda251d,ei:day?0:0.45});
  flag.rotation.y=0.18;
  for(const[lx,lz]of[[-70,10],[-35,-10],[35,10],[70,-10]]){
    _cyl(g,0.08,4.4,lx,deckY+2.2,lz,'#334155',{seg:8});
    _sph(g,0.36,lx,deckY+4.6,lz,day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.2,noShadow:true});
  }
  for(const[tx,tz,s]of[[-112,24,1.1],[-118,-34,1],[112,-26,1.15],[118,32,0.95]]){
    _cyl(g,0.24*s,4.2*s,tx,4.8,tz,'#5d4030',{seg:8});
    _sph(g,3.2*s,tx,8.2,tz,day?'#1e9e57':'#0b7a5c',{sy:0.72});
  }
}

function buildPonagar(){
  // Cua thap va truc than dao huong dong: +z cuc bo xoay ve dong.
  const g=new THREE.Group();g.rotation.y=Math.PI/2;sceneRef.add(g);
  const brick=day?'#c8552e':'#a84324', brick2=day?'#b54424':'#8f351e',
        brick3=day?'#dd7040':'#c25430', stone=day?'#cbb99a':'#8d8272',
        grass=day?'#35c759':'#0da678', dark=day?'#2e1608':'#ffd166';
  const brickOpts={emissive:day?0:0x7c2d12,ei:day?0:0.38,rough:0.92};
  // Ba cap san tren doi giup doc dung thu tu cong, tien dinh, khu thap.
  _box(g,86,1.0,92,0,0.5,4,grass,{noShadow:true});
  _box(g,62,2.4,34,0,1.2,24,day?'#d9c8a3':'#5b5266',{noShadow:true});
  _box(g,64,5.0,42,0,2.5,-13,day?'#c9b48c':'#6b5d6e',{noShadow:true});
  _box(g,66,0.55,44,0,5.25,-13,stone,{noShadow:true});
  for(let i=0;i<9;i++)_box(g,7,0.55,1.7,0,2.7+i*0.34,10.5-i*1.55,stone);
  for(const x of[-24,24])for(const z of[34,8,-28])_lamp(g,x,z,5.5);
  // Mandapa: nen 15 x 20 m, muoi cot lon va muoi hai cot nho bat giac.
  _box(g,17,1.1,22,0,2.95,25,brick2,brickOpts);
  const colAt=(x,z,r,h)=>{
    const c=_cyl(g,r,h,x,3.5+h/2,z,brick,{seg:8,...brickOpts});
    c.rotation.y=Math.PI/8;
    _box(g,r*2.25,0.42,r*2.25,x,3.5+h+0.2,z,brick3,brickOpts);
  };
  for(const x of[-4.6,4.6])for(let i=0;i<5;i++)colAt(x,17.5+i*3.8,0.62,3.6);
  for(const x of[-7.2,7.2])for(let i=0;i<6;i++)colAt(x,16.8+i*3.35,0.42,2.7);
  const doorTex=(main)=>_canvasTex(192,384,(x,w,h)=>{
    x.fillStyle=brick2;x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(255,210,170,.35)';x.lineWidth=3;
    for(let r=0;r<16;r++){x.beginPath();x.moveTo(0,r*24);x.lineTo(w,r*24);x.stroke();}
    x.fillStyle=brick3;x.fillRect(22,18,w-44,74);
    x.fillStyle=day?'#7c2d12':'#ffd166';
    x.beginPath();x.arc(w/2,52,20,0,7);x.fill();
    x.beginPath();x.moveTo(w/2-34,92);x.quadraticCurveTo(w/2,38,w/2+34,92);
    x.closePath();x.fill();
    if(main)for(const sx of[-1,1]){
      x.strokeStyle=day?'#7c2d12':'#ffd166';x.lineWidth=9;
      x.beginPath();x.moveTo(w/2+sx*18,62);
      x.quadraticCurveTo(w/2+sx*58,44,w/2+sx*66,18);x.stroke();
    }
    x.fillStyle=stone;x.fillRect(34,104,w-68,18);
    x.fillStyle=dark;x.beginPath();
    x.moveTo(48,h);x.lineTo(48,178);x.quadraticCurveTo(w/2,116,w-48,178);
    x.lineTo(w-48,h);x.closePath();x.fill();
    x.strokeStyle=brick3;x.lineWidth=10;x.stroke();
  });
  const glow={emissive:day?0:0xffb703,ei:day?0:0.65};
  // Mot ham thap dung chung de bon thap cung ngon ngu gach, khac chieu cao that.
  const tower=(cx,cz,baseW,H,main=false,saddle=false)=>{
    const y0=5.5;
    _box(g,baseW+1.6,1.0,baseW+1.6,cx,y0+0.5,cz,stone);
    const bodyH=H*0.52;
    // Than thu hep dan bang ba lop de khong thanh hop thang dung.
    for(let i=0;i<3;i++){
      const w=baseW*(1-i*0.09),hh=bodyH/3;
      _box(g,w,hh,w,cx,y0+1+hh*(i+0.5),cz,i%2?brick:brick3,brickOpts);
    }
    // Tru ap tuong doc than la chi tiet doc duoc o mat tien.
    for(const px of[-0.38,-0.19,0,0.19,0.38])
      _box(g,baseW*0.075,bodyH*0.92,0.34,cx+px*baseW,
        y0+1+bodyH/2,cz+baseW*0.47,brick2,brickOpts);
    const dw=Math.min(3.1,baseW*0.34),dh=Math.min(6.4,bodyH*0.92);
    _plane(g,dw,dh,cx,y0+1+dh/2,cz+baseW/2+0.22,doorTex(main),glow);
    for(const sx of[-1,1])
      _plane(g,dw*0.82,dh*0.82,cx+sx*(baseW/2+0.06),y0+1+dh*0.46,cz,
        doorTex(false),{ry:sx*Math.PI/2,...glow});
    _plane(g,dw*0.82,dh*0.82,cx,y0+1+dh*0.46,cz-baseW/2-0.06,
      doorTex(false),{ry:Math.PI,...glow});
    let y=y0+1+bodyH;
    if(saddle){
      // Mai yen ngua phan biet hai thap nho voi thap chinh nhieu tang.
      _gable(g,baseW*0.94,H*0.34,baseW*1.12,cx,y+H*0.17,cz,brick2,
        {ry:Math.PI/2,...brickOpts});
      for(const sx of[-1,1]){
        const tip=_cone(g,baseW*0.13,H*0.18,cx+sx*baseW*0.55,y+H*0.36,cz,
          brick3,{seg:8,...brickOpts});
        tip.rotation.z=-sx*0.55;
      }
      y=y+H*0.34;
    }else{
      const tiers=main?4:3,roofH=H-1-bodyH;
      for(let i=0;i<tiers;i++){
        const w=baseW*(0.92-i*0.17),hh=roofH/tiers;
        _box(g,w,hh*0.82,w,cx,y+hh/2,cz,i%2?brick3:brick,brickOpts);
        _box(g,w+0.65,0.34,w+0.65,cx,y+hh*0.88,cz,brick2,brickOpts);
        for(const px of[-1,1])for(const pz of[-1,1])
          _cone(g,Math.max(0.34,w*0.075),hh*0.72,
            cx+px*w*0.48,y+hh*0.72,cz+pz*w*0.48,brick3,
            {seg:8,...brickOpts});
        y+=hh;
      }
    }
    // Chóp lua ket thuc dung silhouette thap Cham.
    _sph(g,Math.max(0.34,baseW*0.07),cx,y+0.28,cz,'#f4b41a',
      {sy:1.45,emissive:0xffb703,ei:day?0.25:1.5});
    _cone(g,Math.max(0.24,baseW*0.05),Math.max(0.8,H*0.045),cx,y+0.85,cz,
      '#f4b41a',{seg:10,emissive:0xffb703,ei:day?0.25:1.4});
  };
  // Vi tri theo ten huong: chinh dong bac, nam, dong nam nho, tay bac sau lung.
  tower(12,-7,10.6,23,true,false);
  tower(-7,-4,8.8,18,false,false);
  tower(-19,5,5.2,7.1,false,true);
  tower(11,-23,6.2,9,false,true);
  // Tuong vao va cay xanh lam khung, khong che mat tien dong.
  _box(g,1.0,2.2,40,-31,6.6,-13,brick2,brickOpts);
  _box(g,62,2.0,1.0,0,6.5,-33,brick2,brickOpts);
  for(const[tx,tz,s]of[[-28,28,1.15],[28,30,1],[-30,-2,1.2],[29,-18,1.05],
      [-24,42,0.9],[24,43,0.95]]){
    _cyl(g,0.24*s,4.4*s,tx,3.2,tz,'#5d4030',{seg:8});
    _sph(g,3.3*s,tx,6.8,tz,day?'#1e9e57':'#0b7a5c',{sy:0.72});
    _sph(g,2.3*s,tx+1.5*s,5.9,tz+0.7*s,day?'#35c759':'#12a150',{sy:0.68});
  }
}

function buildGaDaLat(){
  // Mat tien quay tay nam khoang 255 do la ban, truc nha chay bac bac tay-nam nam dong.
  const g=new THREE.Group();g.rotation.y=-1.309;sceneRef.add(g);
  const wall=day?'#f7c948':'#e0aa3e', wall2=day?'#fde68a':'#f2c66d',
        trim=day?'#fff7d6':'#ffe9b0', roof=day?'#c0392b':'#96281b',
        roof2=day?'#e0523d':'#b03a2a', wood=day?'#6e3b1f':'#4a2712',
        stone=day?'#d8cdb4':'#8d8272', grass=day?'#35c759':'#0da678';
  const L=66.5,D=11.4,H=11;
  _box(g,112,0.4,64,0,0.2,8,grass,{noShadow:true});
  _box(g,96,0.55,24,0,0.28,22,day?'#e9dfc8':'#453d58',{noShadow:true});
  for(const x of[-38,-19,19,38])_lamp(g,x,30,5.5);
  const facade=(cols,doors)=>_canvasTex(1024,256,(x,w,h)=>{
    x.fillStyle=wall;x.fillRect(0,0,w,h);
    x.fillStyle=trim;x.fillRect(0,0,w,16);x.fillRect(0,h-14,w,14);
    const cw=w/cols;
    for(let i=0;i<cols;i++){
      const cx=i*cw+cw/2,isDoor=doors.includes(i);
      x.fillStyle=trim;x.fillRect(cx-cw*0.31,28,cw*0.62,h-42);
      x.fillStyle=isDoor?(day?'#3a2412':'#ffd166'):(day?'#7dd3fc':'#ffd166');
      x.beginPath();x.moveTo(cx-cw*0.24,h-14);x.lineTo(cx-cw*0.24,82);
      x.quadraticCurveTo(cx,34,cx+cw*0.24,82);x.lineTo(cx+cw*0.24,h-14);
      x.closePath();x.fill();
      if(!isDoor){
        const colsGlass=['#ef476f','#ffd166','#06d6a0','#118ab2'];
        for(let r=0;r<3;r++)for(let c=0;c<2;c++){
          x.fillStyle=colsGlass[(i+r+c)%4];
          x.globalAlpha=day?0.75:0.95;
          x.fillRect(cx-cw*0.2+c*cw*0.2,86+r*48,cw*0.17,40);
        }
        x.globalAlpha=1;
      }
      x.strokeStyle='rgba(90,50,20,.55)';x.lineWidth=4;
      x.beginPath();x.moveTo(cx,48);x.lineTo(cx,h-14);x.stroke();
    }
  });
  const glow={emissive:day?0:0xffb703,ei:day?0:0.55};
  // Hai canh thap hon khoi giua de ba chop mai noi len dung ti le.
  for(const sx of[-1,1]){
    _box(g,24.75,5.6,D,sx*20.875,2.8,0,wall);
    _plane(g,24.75,5.2,sx*20.875,2.75,D/2+0.06,facade(6,[]),glow);
    _plane(g,24.75,5.2,sx*20.875,2.75,-D/2-0.06,facade(6,[]),
      {ry:Math.PI,...glow});
    _plane(g,D,5.2,sx*(L/2+0.06),2.75,0,facade(3,[1]),
      {ry:sx*Math.PI/2,...glow});
    _gable(g,D+1.8,3.1,25.8,sx*20.875,7.15,0,roof,{ry:Math.PI/2});
    _box(g,25.4,0.42,0.55,sx*20.875,8.78,0,roof2);
  }
  // Khoi giua dai 37 m gom ca hai canh noi, cao toi dinh 11 m.
  _box(g,17,6.4,D,0,3.2,0,wall2);
  _plane(g,17,6.0,0,3.15,D/2+0.06,facade(5,[2]),glow);
  _plane(g,17,6.0,0,3.15,-D/2-0.06,facade(5,[2]),{ry:Math.PI,...glow});
  // Ba chop nhon la dau hieu nhan dien; mat tam giac quay ra san truoc.
  for(const px of[-10.5,0,10.5]){
    const peakH=px===0?5.6:5.0,baseY=H-peakH;
    _box(g,8.6,baseY-4.6,D-0.6,px,(baseY+4.6)/2,0,wall2);
    _gable(g,9.4,peakH,D+1.4,px,baseY+peakH/2,0,px===0?roof2:roof);
    _cone(g,0.34,1.15,px,H+0.28,D/2+0.45,'#f4b41a',
      {seg:8,emissive:0xffb703,ei:day?0.25:1.3});
    _plane(g,5.8,3.7,px,baseY-0.35,D/2+0.78,_canvasTex(256,192,(x,w,h)=>{
      x.clearRect(0,0,w,h);
      x.fillStyle=trim;x.beginPath();
      x.moveTo(28,h);x.lineTo(28,76);x.quadraticCurveTo(w/2,-18,w-28,76);
      x.lineTo(w-28,h);x.closePath();x.fill();
      const glass=['#ef476f','#ffd166','#06d6a0','#118ab2','#7b2ff7'];
      for(let r=0;r<3;r++)for(let c=0;c<3;c++){
        x.fillStyle=glass[(r*3+c+(px===0?1:0))%5];
        x.globalAlpha=day?0.85:1;
        x.fillRect(42+c*58,58+r*42,50,36);
      }
      x.globalAlpha=1;
    }),glow).material.transparent=true;
  }
  // Dong ho va chu ga o chop giua de doc duoc tu san truoc.
  const clock=_cyl(g,1.55,0.28,0,8.55,D/2+0.82,trim,{seg:32});
  clock.rotation.x=Math.PI/2;
  _plane(g,2.9,2.9,0,8.55,D/2+0.99,_canvasTex(256,256,(x,w,h)=>{
    x.clearRect(0,0,w,h);
    x.fillStyle=day?'#fffdf2':'#ffd166';x.beginPath();
    x.arc(128,128,112,0,7);x.fill();
    x.strokeStyle='#5d3a16';x.lineWidth=12;x.stroke();
    x.fillStyle='#5d3a16';
    for(let i=0;i<12;i++){const a=i*Math.PI/6;
      x.beginPath();x.arc(128+Math.sin(a)*88,128-Math.cos(a)*88,7,0,7);x.fill();}
    x.lineWidth=13;x.lineCap='round';
    x.beginPath();x.moveTo(128,128);x.lineTo(128,58);x.stroke();
    x.beginPath();x.moveTo(128,128);x.lineTo(184,152);x.stroke();
  }),glow).material.transparent=true;
  _plane(g,9.5,1.35,0,6.55,D/2+0.82,_canvasTex(512,80,(x,w,h)=>{
    x.fillStyle=wood;x.fillRect(0,0,w,h);
    x.fillStyle='#ffe9b0';x.textAlign='center';
    x.font='bold 52px Georgia,serif';x.fillText('ĐÀ LẠT',w/2,58);
  }),glow);
  // Hien don khach cot trang phia truoc, mai bang thap hon cua chinh.
  _box(g,30,0.42,6.4,0,4.55,D/2+3.1,roof);
  _box(g,30.6,0.35,0.45,0,4.28,D/2+6.25,trim);
  for(let i=0;i<8;i++){
    const x=-13.1+i*3.75;
    _cyl(g,0.24,4.35,x,2.18,D/2+5.85,trim,{seg:10});
    _cyl(g,0.2,4.35,x,2.18,D/2+0.65,trim,{seg:10});
  }
  // San ga va ray sau nha; ta vet ve bang texture de tiet kiem vat the.
  _box(g,92,0.85,7,0,0.43,-D/2-3.4,stone);
  const sleeperTex=_canvasTex(256,128,(x,w,h)=>{
    x.fillStyle=day?'#8d8574':'#4c5563';x.fillRect(0,0,w,h);
    x.fillStyle='#4a2f1d';
    for(let i=0;i<8;i++)x.fillRect(i*32+5,8,18,h-16);
  },18,1);
  _plane(g,104,4.6,0,0.32,-D/2-9.4,sleeperTex).rotation.x=-Math.PI/2;
  for(const rz of[-0.75,0.75])
    _beam(g,[-52,0.48,-D/2-9.4+rz],[52,0.48,-D/2-9.4+rz],0.09,
      day?'#cbd5e1':'#a5d8ff',{metal:0.65,rough:0.3,noShadow:true});
  // Dau may hoi nuoc den do o ray sau lam diem nhan dien phu.
  const loco=new THREE.Group();loco.position.set(24,0,-D/2-9.4);g.add(loco);
  _box(loco,11,0.65,2.7,0,1.05,0,'#1f2937');
  const boiler=_cyl(loco,1.05,6.4,-1.4,2.35,0,'#111827',
    {seg:18,metal:0.45,rough:0.4});
  boiler.rotation.z=Math.PI/2;
  _box(loco,3.2,3.1,2.8,3.6,2.75,0,'#7f1d1d');
  _gable(loco,3.8,1.0,3.4,3.6,4.75,0,'#111827',{ry:Math.PI/2});
  _cyl(loco,0.42,1.7,-3.9,3.95,0,'#111827',{seg:14,r2:0.62});
  _sph(loco,0.62,-0.4,3.55,0,'#b45309',{sy:0.8,metal:0.5,rough:0.35});
  for(const wx of[-3.8,-1.2,1.5,4.1])for(const wz of[-1.42,1.42]){
    const wheel=_cyl(loco,wx>2?0.62:0.82,0.22,wx,0.82,wz,'#b91c1c',{seg:18});
    wheel.rotation.x=Math.PI/2;
  }
  _sph(loco,0.34,-4.85,2.35,0,day?'#fff7d6':'#ffd166',
    {emissive:0xffb703,ei:day?0.3:2.2,noShadow:true});
  // Thong va bon hoa truoc san tao khung cao nguyen, khong che mat tien.
  for(const[tx,tz,s]of[[-42,18,1.15],[42,18,1.05],[-46,-8,1.25],[46,-10,1.1]]){
    _cyl(g,0.24*s,4.8*s,tx,2.4*s,tz,'#5d4030',{seg:8});
    _cone(g,2.8*s,6.5*s,tx,7.4*s,tz,day?'#15803d':'#0b7a5c',{seg:12});
    _cone(g,2.0*s,4.8*s,tx,10.1*s,tz,day?'#22c55e':'#12a150',{seg:12});
  }
  for(const fx of[-26,26]){
    _cyl(g,3.2,0.65,fx,0.62,27,stone,{seg:24});
    _sph(g,2.7,fx,1.25,27,day?'#ef476f':'#d6336c',{sy:0.34});
    _sph(g,1.8,fx+1.2,1.55,27.8,day?'#ffd166':'#ffb703',{sy:0.34});
  }
}

function buildCanTho(){
  // +x ve bo Vinh Long dong bac khoang 50 do la ban; chi dung doan day vang chinh.
  const g=new THREE.Group();g.rotation.y=0.698;sceneRef.add(g);
  const concrete=day?'#d7dee6':'#b8c7d9', concrete2=day?'#9fb0c0':'#71869c',
        deckCol=day?'#59636e':'#333c47', water=day?'#0e93b8':'#075e82',
        bank=day?'#2fa84f':'#0b7a5c', cable=day?'#f1f5f9':'#a5f3fc';
  const L=1010,W=26,deckY=40.6,topY=175.3,pylonX=275;
  _box(g,1500,0.5,980,0,-0.25,0,water,
    {noShadow:true,emissive:day?0x0077b6:0x00a6c8,ei:day?0.12:0.36,rough:0.3});
  for(const sx of[-1,1]){
    _box(g,340,5,980,sx*690,1.5,0,bank,{noShadow:true});
    _box(g,340,0.8,30,sx*690,4.2,0,deckCol,{noShadow:true});
  }
  // Mat cau rong 26 m, long duong 23,1 m ve trong texture.
  _box(g,L,2.7,W,0,deckY-1.35,0,concrete2);
  const roadTex=_canvasTex(1024,256,(x,w,h)=>{
    x.fillStyle=day?'#46515c':'#2c3540';x.fillRect(0,0,w,h);
    x.fillStyle=day?'#cbd5e1':'#7d8a99';x.fillRect(0,0,w,28);x.fillRect(0,h-28,w,28);
    x.fillStyle='#facc15';x.fillRect(0,h/2-5,w,10);
    x.fillStyle=day?'#f8fafc':'#dbeafe';
    for(let i=0;i<20;i++)for(const y of[72,112,140,180])
      x.fillRect(i*54,y,34,6);
  },16,1);
  _plane(g,L,W,0,deckY+0.06,0,roadTex).rotation.x=-Math.PI/2;
  for(const sz of[-1,1]){
    _beam(g,[-L/2,deckY+1.25,sz*(W/2-0.35)],[L/2,deckY+1.25,sz*(W/2-0.35)],
      0.14,day?'#e2e8f0':'#22d3ee',
      {emissive:day?0:0x06b6d4,ei:day?0:1.25,noShadow:true});
    _box(g,L,0.75,0.45,0,deckY+0.55,sz*(W/2-0.35),concrete);
  }
  _box(g,L,0.9,0.65,0,deckY+0.65,0,concrete);
  // Den doc cau thua de dem doc duoc nhip ma khong nhieu vat the.
  for(let x=-495;x<=495;x+=55)for(const sz of[-1,1]){
    _cyl(g,0.13,7,x,deckY+3.5,sz*(W/2-1.1),'#334155',{seg:8});
    _sph(g,0.55,x,deckY+7.3,sz*(W/2-1.1),day?'#fff7d6':'#ffd166',
      {emissive:0xffb703,ei:day?0.25:2.3,noShadow:true});
  }
  const cableOpts={emissive:day?0x94a3b8:0x22d3ee,ei:day?0.12:1.15,
    metal:0.45,rough:0.35,noShadow:true};
  const pylonOpts={emissive:day?0:0x7dd3fc,ei:day?0:0.32,rough:0.55};
  for(const sx of[-1,1]){
    const px=sx*pylonX;
    // Be tru giua song va hai chan chu Y nguoc khép dan len mat cau.
    _box(g,34,5,44,px,1.5,0,concrete2);
    _box(g,24,4,36,px,5.5,0,concrete);
    for(const sz of[-1,1]){
      _beam(g,[px,6,sz*13.5],[px,deckY+16,sz*3.2],2.45,concrete,pylonOpts);
      _beam(g,[px,deckY+12,sz*3.6],[px,deckY+42,sz*1.55],2.15,concrete,pylonOpts);
    }
    _beam(g,[px,deckY+38,0],[px,topY,0],2.35,concrete,pylonOpts);
    _box(g,5.6,7,5.6,px,deckY+39,0,concrete,pylonOpts);
    _sph(g,1.15,px,topY+0.8,0,day?'#fff7d6':'#ff4757',
      {emissive:day?0xffb703:0xff2d55,ei:day?0.35:2.4,noShadow:true});
    // Day vang hinh quat hai mat phang; neo thua hon that de nhe may yeu.
    for(const dir of[-1,1]){
      const maxOff=dir*sx<0?262:228;
      for(let i=0;i<14;i++){
        const t=i/13,off=34+t*(maxOff-34);
        const anchorY=deckY+48+t*(topY-deckY-58);
        for(const sz of[-1,1])
          _beam(g,[px,anchorY,sz*1.35],
            [px+dir*off,deckY+1.1,sz*(W/2-0.8)],0.17,cable,cableOpts);
      }
    }
  }
  // Tru nhip bien theo so do 40+40+150 moi phia, khong dung cau dan dai.
  for(const x of[-505,-465,-425,-pylonX,pylonX,425,465,505]){
    if(Math.abs(x)===pylonX)continue;
    for(const sz of[-1,1])
      _cyl(g,2.0,deckY-3,x,(deckY-3)/2+2,sz*8.5,concrete2,{seg:14});
    _box(g,5.5,2.6,25,x,deckY-4.1,0,concrete);
    _box(g,13,3.5,27,x,1.2,0,concrete2);
  }
  // Tau nho duoi nhip chinh cho thay tinh khong 39 m, khong phong ti le cau.
  const ship=new THREE.Group();ship.position.set(0,0,92);ship.rotation.y=0.12;g.add(ship);
  _box(ship,86,5,15,0,2.5,0,day?'#b91c1c':'#7f1d1d');
  _box(ship,18,11,13,-30,10,0,day?'#f8fafc':'#cbd5e1');
  for(let i=0;i<5;i++)
    _box(ship,10,5.5,12,-8+i*12,8.2,0,
      ['#118ab2','#06d6a0','#ffd166','#ef476f','#7b2ff7'][i]);
  _cyl(ship,0.22,17,38,12,0,'#334155',{seg:8});
  _sph(ship,0.65,38,20.8,0,day?'#fff7d6':'#ffd166',
    {emissive:0xffb703,ei:day?0.3:2.2,noShadow:true});
}
