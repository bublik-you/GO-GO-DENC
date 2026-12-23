import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installAbortCompatibility } from '../src/wind/behavior/abortCompatibility.ts';

test('compatible abort signals propagate cancellation, reason and timeout',async()=>{
  const nativeAny=AbortSignal.any, nativeTimeout=AbortSignal.timeout;
  try {
    AbortSignal.any=undefined; AbortSignal.timeout=undefined;
    installAbortCompatibility();
    const first=new AbortController(), second=new AbortController();
    const combined=AbortSignal.any([first.signal,second.signal]);
    assert.equal(combined.aborted,false);
    second.abort('cancelled');
    assert.equal(combined.aborted,true);
    assert.equal(combined.reason,'cancelled');
    const previous=new AbortController(); previous.abort('old');
    assert.equal(AbortSignal.any([previous.signal]).reason,'old');
    const timeout=AbortSignal.timeout(1);
    await new Promise(resolve=>timeout.addEventListener('abort',resolve,{once:true}));
    assert.equal(timeout.reason.name,'TimeoutError');
  } finally { AbortSignal.any=nativeAny; AbortSignal.timeout=nativeTimeout; }
});
