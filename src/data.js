import { supabase } from './auth';

function ensureClient() {
  if (!supabase) throw new Error('Add your Supabase URL and publishable key to .env.local first.');
  return supabase;
}

export async function loadWorkspace(userId) {
  const client = ensureClient();
  const { data, error } = await client
    .from('businesses')
    .select('id, name, product_description, targets(id, request_description, buyer_description, desired_volume, active, created_at)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const targets = (data.targets || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(item => ({
    targetId: item.id,
    product: item.request_description || data.product_description,
    target: item.buyer_description,
    volume: item.desired_volume || '',
    active: item.active,
    createdAt: item.created_at,
  }));
  const target = targets[0];
  if (!target) return null;
  return { id: data.id, name: data.name, ...target, targets };
}

export async function saveWorkspace(userId, current, next) {
  const client = ensureClient();
  let businessId = current?.id;
  let targetId = current?.targetId;
  if (businessId) {
    const { error } = await client.from('businesses').update({ name: next.name, product_description: next.product }).eq('id', businessId);
    if (error) throw error;
  } else {
    const { data, error } = await client.from('businesses').insert({ owner_id: userId, name: next.name, product_description: next.product }).select('id').single();
    if (error) throw error;
    businessId = data.id;
  }
  if (targetId) {
    const { error } = await client.from('targets').update({ request_description: next.product, buyer_description: next.target, desired_volume: next.volume, active: true }).eq('id', targetId);
    if (error) throw error;
  } else {
    const { data, error } = await client.from('targets').insert({ business_id: businessId, request_description: next.product, buyer_description: next.target, desired_volume: next.volume, active: true }).select('id, created_at').single();
    if (error) throw error;
    targetId = data.id;
  }
  const savedTarget = { targetId, product: next.product, target: next.target, volume: next.volume, active: true };
  return { ...next, id: businessId, ...savedTarget, targets: [savedTarget] };
}

export async function createTarget(businessId, next) {
  const client = ensureClient();
  const { data, error } = await client
    .from('targets')
    .insert({ business_id: businessId, request_description: next.product, buyer_description: next.target, desired_volume: next.volume || '', active: true })
    .select('id, request_description, buyer_description, desired_volume, active, created_at')
    .single();
  if (error) throw error;
  return {
    targetId: data.id,
    product: data.request_description,
    target: data.buyer_description,
    volume: data.desired_volume || '',
    active: data.active,
    createdAt: data.created_at,
  };
}

export async function loadUpdates(businessId) {
  const client = ensureClient();
  const { data, error } = await client.from('agent_updates').select('id, message, created_at').eq('business_id', businessId).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data || [];
}

function mapMatch(match) {
  return {
    id: match.id,
    company: match.preview_name || 'Private buyer match',
    person: match.preview_location || 'Details stay private until both agree',
    role: '',
    city: match.preview_location || '',
    fit: match.fit_score,
    status: match.status,
    note: match.reason,
    time: new Date(match.created_at).toLocaleString(),
    icon: 'AI',
  };
}

export async function loadMatches(businessId) {
  const client = ensureClient();
  const { data, error } = await client.from('matches').select('id, buyer_business_id, seller_business_id, fit_score, reason, status, created_at, preview_name, preview_location').or(`buyer_business_id.eq.${businessId},seller_business_id.eq.${businessId}`).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(mapMatch);
}

export async function respondToMatch(matchId, accept) {
  const client = ensureClient();
  const { data, error } = await client.rpc('respond_to_match', { p_match_id: matchId, p_decision: accept });
  if (error) throw error;
  return mapMatch(data);
}

export async function askAgent({ message, business, targets, history }) {
  const client = ensureClient();
  const { data, error } = await client.functions.invoke('agent-chat', {
    body: { message, business, targets, history },
  });
  if (error) throw error;
  if (!data?.reply) throw new Error(data?.error || 'The agent did not return an answer.');
  return data.reply;
}

function mediaBucket() {
  return import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'business-files';
}

export async function loadTargetMedia(targetId) {
  const client = ensureClient();
  const { data, error } = await client.from('target_media').select('id, storage_path, file_name, media_type, created_at').eq('target_id', targetId).order('created_at', { ascending: false });
  if (error) throw error;
  if (!data?.length) return [];
  const { data: signed, error: signedError } = await client.storage.from(mediaBucket()).createSignedUrls(data.map(item => item.storage_path), 60 * 60);
  if (signedError) throw signedError;
  return data.map((item, index) => ({ ...item, url: signed?.[index]?.signedUrl || '' }));
}

export async function uploadTargetMedia(userId, targetId, file) {
  const client = ensureClient();
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  if (!isImage && !isVideo) throw new Error('Please choose an image or a short video.');
  if (file.size > 25 * 1024 * 1024) throw new Error('Please keep each photo or video under 25 MB.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100);
  const path = `${userId}/${targetId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await client.storage.from(mediaBucket()).upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;
  const { data, error } = await client.from('target_media').insert({ target_id: targetId, storage_path: path, file_name: file.name, media_type: isVideo ? 'video' : 'image' }).select('id, storage_path, file_name, media_type, created_at').single();
  if (error) {
    await client.storage.from(mediaBucket()).remove([path]);
    throw error;
  }
  const { data: signed, error: signedError } = await client.storage.from(mediaBucket()).createSignedUrl(path, 60 * 60);
  if (signedError) throw signedError;
  return { ...data, url: signed.signedUrl };
}
