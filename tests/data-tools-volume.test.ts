import assert from 'node:assert/strict'
import test from 'node:test'
import { feedback } from '../lib/data-tools/feedback'
import { experiment } from '../lib/data-tools/experiment'
import { catalog } from '../lib/data-tools/catalog'

test('1,000 feedback records retain source coverage and recompute actual theme counts',()=>{
 const report=feedback({file:{name:'feedback-export.csv',text:'id,text,rating,date\n'+Array.from({length:1000},(_,i)=>`r${i},${i%2?'Delivery delayed':'Support helpful'},${i%2?1:5},2026-09-01`).join('\n')},mapping:{id:'id',text:'text',rating:'rating',date:'date'}})
 assert.equal(report.rows.length,1000);assert.equal(report.negative,500);assert.equal(report.counts.find(row=>row.theme==='Delivery')?.count,500);assert.equal(report.counts.find(row=>row.theme==='Support')?.count,500)
})
test('10,000 user outcomes are analyzed without invalid numeric results',()=>{
 const report=experiment({file:{name:'outcomes-export.csv',text:'id,group,converted\n'+Array.from({length:10000},(_,i)=>`u${i},${i<5000?'A':'B'},${i%5===0?1:0}`).join('\n')},mapping:{user:'id',variant:'group',converted:'converted'},control:'A',treatment:'B',allocation:.5,randomized:true,complete:true})
 assert.equal(report.users,10000);assert.equal(report.difference,0);assert.equal(report.srm,false);assert.ok(report.p!>.999999);assert.ok(report.interval!.every(Number.isFinite))
})
test('1,000-by-1,000 catalog comparison produces bounded candidates with correct unique GTIN priority',()=>{
 const check=(base:string)=>{let sum=0;for(let i=base.length-1,w=3;i>=0;i--,w=w===3?1:3)sum+=Number(base[i])*w;return base+(10-sum%10)%10}
 const rows=Array.from({length:1000},(_,i)=>`${i},Common item ${i},Brand,500ml,${check(String(10000000000+i))}`)
 const file={name:'catalog.csv',text:'id,name,brand,size,gtin\n'+rows.join('\n')},mapping={id:'id',name:'name',brand:'brand',size:'size',barcode:'gtin'}
 const report=catalog({left:{file,mapping},right:{file,mapping}})
 assert.equal(report.matches.length,1000);assert.ok(report.matches.every(row=>row.candidates.length<=3&&row.candidates[0].right.id===row.left.id&&row.candidates[0].conflicts.length===0))
})
