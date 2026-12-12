import {Board} from '../worker/requests-worker.js';
import assert from 'node:assert/strict';
const memory = new Map(), storage = {
  async get(key) { return structuredClone(memory.get(key)); },
  async put(key,value) { memory.set(key,structuredClone(value)); },
  async delete(key) {return memory.delete(key);}
};
const board = new Board({storage},{});
const codes=['en','hu','de','es','it','fr','pt-BR','pt-PT','ja','zh-Hant'];
for(const [i,lang] of codes.entries()) {
  const title='Aera · '+lang+' 📍';
  const fetchBoard=async (action,body) => {
    const res=await board.fetch(new Request('https://aerahealth.app/api/requests/'+action,{
      method:body?'POST':'GET',headers:{'cf-connecting-ip':'127.0.0.'+(i+1)},body:JSON.stringify(body)
    }));
    assert.equal(res.status,200);
    return res.json()
  };
  const voter='test-only-user-'+lang;
  const post=await fetchBoard('posts',{voter,title,details:'Test',email:'discard@example.test',lang});
  assert.equal(post.lang,lang);
  assert.equal(post.votes,1);
  const {id} = post;
  const down=await fetchBoard('vote',{voter,id});
  assert.equal(down.votes,0);
  const up=await fetchBoard('vote',{voter,id});
  assert.equal(up.votes,1);
  await fetchBoard('comment',{id,text:'こんにちは '+lang});
  const all=await fetchBoard('posts');
  assert.equal(all.length,i+1);
  assert.equal(all[i].title,title);
  assert.equal(all[i].lang,lang);
  assert.equal(all[i].comments[0].text,'こんにちは '+lang);
  assert(!JSON.stringify(all).includes('discard@example.test'));
  assert(!JSON.stringify(all).includes('test-only-user-'));
}
console.log('10/10 localized board posts, vote, undo, reply, list, public readback and email omission checks passed in memory.');
