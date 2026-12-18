import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseSocialLoginFragment,confirmSocialLoginMfa} from './social-login-flow';

test('fragment parsing distinguishes absent, empty and explicit provider errors',()=>{
  assert.equal(parseSocialLoginFragment('#error=').hasError,true);
  assert.equal(parseSocialLoginFragment('#error=').error,'');
  assert.equal(parseSocialLoginFragment('').hasError,false);
  assert.equal(parseSocialLoginFragment('#error=denied').error,'denied');
  const user={id:'account',email:'demo@example.test'};
  const result=parseSocialLoginFragment('#'+new URLSearchParams({token:'test-token',user:JSON.stringify(user),mfa_required:'true',challenge_id:'challenge',email:user.email}));
  assert.deepEqual(result.user,user);
  assert.equal(result.mfaRequired,true);
  assert.equal(result.challengeId,'challenge');
  assert.equal(result.emailHint,user.email);
  assert.equal(parseSocialLoginFragment('#token=test-token&user=invalid').tokenInvalid,true);
});

test('MFA confirmation preserves the request contract and requires both values for a session',async()=>{
  const user={id:'account',email:'demo@example.test'};
  const send=async<T>(path:string,method:'POST',body:Record<string,string>):Promise<T>=>{
    assert.equal(path,'/auth/login');assert.equal(method,'POST');
    assert.deepEqual(body,{email:user.email,mfa_challenge_id:'challenge',mfa_code:'123456'});
    return {token:'test-token',user} as T;
  };
  assert.deepEqual(await confirmSocialLoginMfa(send,user.email,'challenge','123456'),{token:'test-token',user});
  await assert.rejects(()=>confirmSocialLoginMfa(async<T>()=>({token:'test-token'} as T),user.email,'challenge','123456'),/não retornou uma sessão/);
});
