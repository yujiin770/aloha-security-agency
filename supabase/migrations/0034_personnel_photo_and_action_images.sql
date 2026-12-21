-- ===========================================================================
-- 0034 — Personnel 2x2 photo and supporting images on disciplinary actions
-- ===========================================================================
-- 1. The 2x2 ID photo. `personnel.photo_path` and the private
--    `personnel-images` bucket already exist (0005, 0010); the app now
--    uploads to `{personnel_id}/photo-{uuid}.{ext}` and saves the key in
--    photo_path through the ordinary personnel update policy. Nothing to
--    change in the schema for it.
--
-- 2. A supporting image on the Reason of a violation, suspension,
--    resignation or termination (an incident photo, a signed letter, a
--    notice). `personnel_actions` is append-only and written only by the
--    0027 RPCs, so rather than restating every one of them the image is
--    attached in a second step by attach_personnel_action_image(), which
--    only ever fills an empty slot on an action the caller recorded moments
--    ago. The file lives in `personnel-images` at
--    `{personnel_id}/actions/{action_type}-{uuid}.{ext}`, so the bucket's
--    existing staff-only policies cover it.
-- ===========================================================================

alter table public.personnel_actions
  add column if not exists attachment_path text;

comment on column public.personnel_actions.attachment_path is
  'Optional supporting image for the reason (0034): object key in the personnel-images bucket, {personnel_id}/actions/…';

create or replace function public.attach_personnel_action_image(
  p_personnel_id uuid,
  p_action_type  public.personnel_action_type,
  p_path         text
)
returns public.personnel_actions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.personnel_actions;
begin
  perform public.assert_can_discipline_personnel();

  if p_path is null
     or p_path not like p_personnel_id::text || '/actions/%'
     or p_path like '%..%' then
    raise exception 'That image does not belong to this personnel record.';
  end if;

  if p_action_type not in ('violation', 'suspension', 'resignation', 'termination') then
    raise exception 'Images can only be attached to a violation, suspension, resignation or termination.';
  end if;

  -- The newest matching action this caller just recorded, still without an
  -- image. Older entries in the log are never touched.
  select * into v_row
    from public.personnel_actions
   where personnel_id = p_personnel_id
     and action_type = p_action_type
     and recorded_by = (select auth.uid())
     and attachment_path is null
     and created_at > now() - interval '15 minutes'
   order by created_at desc
   limit 1
   for update;

  if v_row.id is null then
    raise exception 'No recent action was found to attach this image to.';
  end if;

  update public.personnel_actions
     set attachment_path = p_path
   where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.attach_personnel_action_image(uuid, public.personnel_action_type, text)
  from public, anon;
grant execute on function public.attach_personnel_action_image(uuid, public.personnel_action_type, text)
  to authenticated;
