import { supabase } from './auth';

function ensureClient() {
  if (!supabase) throw new Error('Add your Supabase URL and publishable key to .env.local first.');
  return supabase;
}

export async function loadWorkspace(userId) {
  const client = ensureClient();
  const { data, error } = await client
    .from('businesses')
    .select('id, name, product_description, targets(id, buyer_description, desired_volume, active)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const target = data.targets?.find(item => item.active) || data.targets?.[0];
  if (!target) return null;
  return { id: data.id, targetId: target.id, name: data.name, product: data.product_description, target: target.buyer_description, volume: target.desired_volume || '' };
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
    const { error } = await client.from('targets').update({ buyer_description: next.target, desired_volume: next.volume, active: true }).eq('id', targetId);
    if (error) throw error;
  } else {
    const { data, error } = await client.from('targets').insert({ business_id: businessId, buyer_description: next.target, desired_volume: next.volume, active: true }).select('id').single();
    if (error) throw error;
    targetId = data.id;
  }
  return { ...next, id: businessId, targetId };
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
