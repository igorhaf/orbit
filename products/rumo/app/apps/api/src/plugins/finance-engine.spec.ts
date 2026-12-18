import assert from "node:assert/strict";
import { test } from "node:test";
import { detectRecurringTransactions, formatMinorUnits, signedTransactionAmount, stableJson, toMinorUnits } from "./finance-engine";

test("money uses integer minor units and stable decimal rounding",()=>{
  assert.equal(toMinorUnits("125.335"),"12534");
  assert.equal(toMinorUnits("-0.10"),"-10");
  assert.equal(formatMinorUnits("-10005"),"-100.05");
  assert.throws(()=>toMinorUnits("R$ 5,00"));
});

test("bank debit and credit directions are explicit and signed",()=>{
  assert.deepEqual(signedTransactionAmount("12.34","DEBIT"),{amountMinor:"-1234",direction:"expense"});
  assert.deepEqual(signedTransactionAmount("12.34","CREDIT"),{amountMinor:"1234",direction:"income"});
  assert.deepEqual(signedTransactionAmount("12.34","UNKNOWN"),{amountMinor:"1234",direction:"unknown"});
});

test("stable JSON ignores object insertion order",()=>{
  assert.equal(stableJson({z:1,a:{b:2,a:1}}),stableJson({a:{a:1,b:2},z:1}));
});

test("recurrence detection requires at least three comparable monthly entries",()=>{
  const matches=detectRecurringTransactions([
    {date:"2026-01-01",description:"Assinatura streaming 123",amountMinor:"-1990",currency:"BRL"},
    {date:"2026-02-01",description:"Assinatura streaming 456",amountMinor:"-1990",currency:"BRL"},
    {date:"2026-03-01",description:"Assinatura streaming 789",amountMinor:"-1990",currency:"BRL"},
  ]);
  assert.equal(matches.length,1);
  assert.equal(matches[0].frequency,"monthly");
  assert.equal(detectRecurringTransactions([{date:"2026-01-01",description:"Assinatura streaming",amountMinor:"-1990",currency:"BRL"}]).length,0);
});
