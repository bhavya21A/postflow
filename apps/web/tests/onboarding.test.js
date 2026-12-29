import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewGreeting, overviewMembership, sessionKey } from '../src/onboarding.js';
const user={user_metadata:{full_name:'  Alex Creator  '}};
test('first and returning sessions get distinct greetings',()=>{
  assert.equal(overviewGreeting(user,true),'Welcome to ApnaFlow, Alex');
  assert.equal(overviewGreeting(user,false),'Welcome back, Alex');
  assert.equal(overviewGreeting(user,null),'Hello, Alex');
});
test('missing or malformed names still produce safe greetings',()=>{
  assert.equal(overviewGreeting({user_metadata:{name:123}},true),'Welcome to ApnaFlow');
  assert.equal(overviewGreeting({},false),'Welcome back');
  assert.equal(overviewGreeting({},null),'Your publishing workspace');
});
test('session key is stable across token refresh and changes on a new login',()=>{
  const token=id=>({access_token:'a.'+btoa(JSON.stringify({session_id:id}))+'.c'});
  assert.equal(sessionKey(token('session-one')),'session-one');
  assert.equal(sessionKey(token('session-two')),'session-two');
  assert.equal(sessionKey({access_token:'bad'}),null);
  assert.equal(sessionKey(null),null);
});
test('membership uses actual entitlement and never invents an active trial',()=>{
  assert.equal(overviewMembership({status:'owner'}),'Lifetime Premium');
  assert.match(overviewMembership({status:'not_started',gate_enabled:false}),/Preview access/);
  assert.equal(overviewMembership({status:'expired',gate_enabled:true}),'Trial expired');
  assert.equal(overviewMembership(null),null);
});
