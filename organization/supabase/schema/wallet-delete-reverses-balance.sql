-- =====================================================================
-- Deleting a wallet history entry puts the balance back
-- =====================================================================
-- Wallet Requests / Branch Transactions let the head office delete an
-- entry, but the delete only removed the row: a centre with two approved
-- Rs 100 recharges (balance Rs 200) still had Rs 200 after one of them was
-- deleted. The balance and the history no longer agreed.
--
-- delete_wallet_transaction() removes the entry and undoes what it did to
-- the balance, in one transaction with the wallet row locked:
--   * a COMPLETED credit (recharge)  -> balance goes down by its amount
--   * a COMPLETED debit  (a charge)  -> balance goes up by its amount
--   * a PENDING or FAILED entry      -> never touched the balance, so
--                                       nothing changes
-- The balance may go below zero when the centre has already spent the
-- money being taken back; that is the true position, so it is kept.
--
-- Head office only (SUPER_ADMIN / ORGANIZATION_ADMIN), and only for a
-- branch of the admin's own organisation. Writes an audit event.
--
-- Run once in the Supabase SQL editor. Safe to re-run.
-- =====================================================================

create or replace function public.delete_wallet_transaction(p_transaction_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx        record;
  v_wallet    record;
  v_org       text;
  v_before    double precision;
  v_after     double precision;
  v_change    double precision := 0;
  v_now       timestamp(3) := current_timestamp;
begin
  if not public.is_org_admin() then
    raise exception 'Only the head office can delete wallet entries.';
  end if;

  select * into v_tx
    from public.branch_transactions
   where "id" = p_transaction_id
   for update;

  if not found then
    raise exception 'That wallet entry no longer exists.';
  end if;

  select "organizationId" into v_org from public.branches where "id" = v_tx."branchId";
  if public.jwt_org_id() is not null and v_org is not null and v_org <> public.jwt_org_id() then
    raise exception 'That wallet entry belongs to another organisation.';
  end if;

  -- Only an entry that moved the balance is reversed.
  if upper(coalesce(v_tx."status"::text, '')) = 'COMPLETED' then
    if upper(coalesce(v_tx."type"::text, '')) = 'DEBIT' then
      v_change := abs(coalesce(v_tx."amount", 0));
    else
      v_change := -abs(coalesce(v_tx."amount", 0));
    end if;
  end if;

  select * into v_wallet
    from public.branch_wallets
   where "branchId" = v_tx."branchId"
   for update;

  v_before := coalesce(v_wallet."balance", 0);
  v_after  := v_before + v_change;

  if v_change <> 0 then
    if v_wallet."id" is not null then
      update public.branch_wallets
         set "balance" = v_after, "updatedAt" = v_now
       where "id" = v_wallet."id";
    else
      insert into public.branch_wallets ("id", "branchId", "balance", "isActive", "createdAt", "updatedAt")
      values (gen_random_uuid()::text, v_tx."branchId", v_after, true, v_now, v_now);
    end if;
  end if;

  delete from public.branch_transactions where "id" = p_transaction_id;

  begin
    insert into public.audit_events (
      "id", "actorId", "organizationId", "branchId", "action", "entityType", "entityId", "before", "after", "createdAt"
    ) values (
      gen_random_uuid()::text,
      auth.uid()::text,
      v_org,
      v_tx."branchId",
      'WALLET_ENTRY_DELETED',
      'BranchTransaction',
      p_transaction_id,
      jsonb_build_object(
        'type', v_tx."type", 'status', v_tx."status", 'amount', v_tx."amount",
        'reference', v_tx."reference", 'balance', v_before
      ),
      jsonb_build_object('balance', v_after, 'change', v_change),
      v_now
    );
  exception when undefined_table or undefined_column then
    -- A database without the audit table still gets the delete.
    null;
  end;

  return jsonb_build_object(
    'success', true,
    'transactionId', p_transaction_id,
    'branchId', v_tx."branchId",
    'change', v_change,
    'balanceBefore', v_before,
    'balanceAfter', v_after
  );
end;
$$;

revoke all on function public.delete_wallet_transaction(text) from public, anon;
grant execute on function public.delete_wallet_transaction(text) to authenticated;

notify pgrst, 'reload schema';

-- Check.
select 'delete_wallet_transaction()' as thing,
       exists (select 1 from pg_proc where proname = 'delete_wallet_transaction') as present;
