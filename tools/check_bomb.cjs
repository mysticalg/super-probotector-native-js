const assert=require('node:assert/strict'),Bomb=require('../web/stage1-bomb.js'),ref=require('../reverse-engineering/stage1-bomb-reference.json');
let count=0;const b=new Bomb();
for(const f of ref.frames){if(!f.before.radius)continue;if(!count){Object.assign(b,f.before,{started:false});}const car={...f.before.car};b.step({phase:f.before.phase,actors:[car]});assert.equal(car.hp,f.carHp,`car bomb damage ${count}`);for(const k of ['radius','fraction','acceleration','x','y','stock'])assert.equal(b[k],f.after[k],`${count} ${k}`);count++;}
let pixels=0;
for(const f of ref.windows){Object.assign(b,{radius:f.radius,x:f.x,y:f.y});for(let y=f.top;y<f.bottom;y++){
 const actual=b.span(y,ref.circle),w=f.lines[y-f.top],expected=[w&255,w>>>8];assert.deepEqual(actual,expected,`radius ${f.radius} row ${y}`);pixels++;
}}
const stock=new Bomb();assert.equal(stock.stock,1);assert.ok(stock.use({x:56,y:200}));assert.equal(stock.stock,0);assert.equal(stock.use({x:56,y:200}),false);stock.stock=1;assert.equal(stock.use({x:56,y:200}),false);
console.log(`${count} original bomb expansion states and ${pixels} native window scanlines match; stock and active-bomb rejection passed.`);
