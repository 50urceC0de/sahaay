import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestOtp, restoreUser, signOut, updateUserName, usingSupabaseAuth, verifyOtp } from './auth';
import { loadMatches, loadUpdates, loadWorkspace, respondToMatch, saveWorkspace } from './data';
import './styles.css';

const languages = {
  en: 'English', as: 'অসমীয়া', bn: 'বাংলা', brx: 'बड़ो', doi: 'डोगरी',
  gu: 'ગુજરાતી', hi: 'हिंदी', kn: 'ಕನ್ನಡ', ks: 'کٲشُر', kok: 'कोंकणी',
  mai: 'मैथिली', ml: 'മലയാളം', mni: 'মৈতৈলোন্', mr: 'मराठी', ne: 'नेपाली',
  or: 'ଓଡ଼ିଆ', pa: 'ਪੰਜਾਬੀ', sa: 'संस्कृतम्', sat: 'ᱥᱟᱱᱛᱟᱲᱤ', sd: 'سنڌي',
  ta: 'தமிழ்', te: 'తెలుగు', ur: 'اردو'
};
const speechLocales = {
  en: 'en-IN', as: 'as-IN', bn: 'bn-IN', brx: 'hi-IN', doi: 'hi-IN', gu: 'gu-IN',
  hi: 'hi-IN', kn: 'kn-IN', ks: 'ur-PK', kok: 'mr-IN', mai: 'hi-IN', ml: 'ml-IN',
  mni: 'bn-IN', mr: 'mr-IN', ne: 'ne-NP', or: 'or-IN', pa: 'pa-IN', sa: 'hi-IN',
  sat: 'hi-IN', sd: 'ur-PK', ta: 'ta-IN', te: 'te-IN', ur: 'ur-PK'
};
const copy = {
  en: { home: 'Home', agent: 'My agent', target: 'My target', deals: 'My deals', business: 'My business', newTarget: 'New target', whatsapp: 'WhatsApp updates', alertsOn: 'Match alerts are on', alertsOff: 'Updates are paused', notifications: 'Updates for you', private: 'Private to you', talk: 'Talk to your agent', talkSub: 'Use simple words. Your agent will ask before changing anything important.', online: 'Online', buyer: 'Change my buyer', product: 'I have a new product', status: 'Ask for status', write: 'Tell your agent what changed…', listening: 'Listening…', upload: 'Upload photo or document', speak: 'Speak your message', check: 'Check the new target', control: 'You stay in control. Nothing changes until you save.', sell: 'What I should sell', find: 'Who I should find', order: 'Good first order', keep: 'Keep old target', use: 'Use this target', welcome: 'Your sales agent is ready', login: 'Use your mobile number. One number has one Sahaay account — no passwords to remember.', number: 'Mobile number', send: 'Send me a code' },
  hi: { home: 'होम', agent: 'मेरा एजेंट', target: 'मेरा लक्ष्य', deals: 'मेरे सौदे', business: 'मेरा व्यापार', newTarget: 'नया लक्ष्य', whatsapp: 'WhatsApp अपडेट', alertsOn: 'मैच की सूचना चालू है', alertsOff: 'अपडेट रुके हैं', notifications: 'आपके अपडेट', private: 'सिर्फ आपके लिए', talk: 'अपने एजेंट से बात करें', talkSub: 'सरल शब्दों में बोलें या लिखें। बदलाव से पहले एजेंट आपसे पूछेगा।', online: 'ऑनलाइन', buyer: 'खरीदार बदलें', product: 'नया प्रोडक्ट है', status: 'स्थिति पूछें', write: 'एजेंट को बताइए क्या बदला…', listening: 'सुन रहा हूँ…', upload: 'फोटो या दस्तावेज़ अपलोड करें', speak: 'बोलकर बताइए', check: 'नया लक्ष्य जाँचें', control: 'नियंत्रण आपके हाथ में है। सेव करने तक कुछ नहीं बदलेगा।', sell: 'क्या बेचना है', find: 'किसे ढूँढना है', order: 'पहला अच्छा ऑर्डर', keep: 'पुराना लक्ष्य रखें', use: 'यह लक्ष्य इस्तेमाल करें', welcome: 'आपका सेल्स एजेंट तैयार है', login: 'अपना मोबाइल नंबर डालें। एक नंबर से सिर्फ एक Sahaay खाता बनता है।', number: 'मोबाइल नंबर', send: 'कोड भेजें' },
  gu: { home: 'હોમ', agent: 'મારો એજન્ટ', target: 'મારું લક્ષ્ય', deals: 'મારા સોદા', business: 'મારો વ્યવસાય', newTarget: 'નવું લક્ષ્ય', whatsapp: 'WhatsApp અપડેટ', alertsOn: 'મેચની સૂચના ચાલુ છે', alertsOff: 'અપડેટ રોકાયા છે', notifications: 'તમારા અપડેટ', private: 'ફક્ત તમારા માટે', talk: 'તમારા એજન્ટ સાથે વાત કરો', talkSub: 'સરળ શબ્દોમાં બોલો કે લખો. ફેરફાર પહેલાં એજન્ટ પૂછશે.', online: 'ઓનલાઇન', buyer: 'ખરીદદાર બદલો', product: 'નવું ઉત્પાદન છે', status: 'સ્થિતિ પૂછો', write: 'એજન્ટને કહો શું બદલાયું…', listening: 'સાંભળી રહ્યો છું…', upload: 'ફોટો અથવા દસ્તાવેજ અપલોડ કરો', speak: 'બોલીને કહો', check: 'નવું લક્ષ્ય તપાસો', control: 'નિયંત્રણ તમારા હાથમાં છે. સેવ કર્યા વગર કંઈ બદલાશે નહીં.', sell: 'શું વેચવું છે', find: 'કોને શોધવું છે', order: 'સારો પહેલો ઓર્ડર', keep: 'જૂનું લક્ષ્ય રાખો', use: 'આ લક્ષ્ય વાપરો', welcome: 'તમારો સેલ્સ એજન્ટ તૈયાર છે', login: 'તમારો મોબાઇલ નંબર નાખો. એક નંબરથી ફક્ત એક Sahaay ખાતું બને છે.', number: 'મોબાઇલ નંબર', send: 'કોડ મોકલો' },
};
const t = (language, key) => copy[language]?.[key] || copy.en[key] || key;
function agentMessage(language, key, business) {
  const messages = {
    en: { welcome: `Hi! I’m your private sales agent. I’m looking for ${business.target.toLowerCase()} for ${business.product.toLowerCase()}. You can tell me about a new product, buyer, city, or order size anytime.` },
    hi: { welcome: `नमस्ते! मैं आपका निजी सेल्स एजेंट हूँ। मैं ${business.product} के लिए ${business.target} ढूँढ रहा हूँ। आप कभी भी नया प्रोडक्ट, खरीदार, शहर या ऑर्डर की संख्या बता सकते हैं।` },
    gu: { welcome: `નમસ્તે! હું તમારો ખાનગી સેલ્સ એજન્ટ છું. હું ${business.product} માટે ${business.target} શોધી રહ્યો છું. તમે ક્યારેય નવું ઉત્પાદન, ખરીદદાર, શહેર કે ઓર્ડરની સંખ્યા કહી શકો છો.` },
  };
  return messages[language]?.[key] || messages.en[key];
}

function Icon({ name, size = 20 }) {
  const paths = {
    home: 'M3 10.7 12 3l9 7.7v9.1a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 19.8v-9.1ZM9 21v-6h6v6',
    target: 'M12 3v3m0 6a3 3 0 1 0 0 .01M21 12h-3m-6 6v3M6 12H3m3.6-6.4L4.5 3.5m13 13 2.1 2.1m0-15.1-2.1 2.1m-13 11 2.1-2.1M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z',
    chat: 'M20 15a3 3 0 0 1-3 3H8l-5 3v-12a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v6Z',
    user: 'M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    plus: 'M12 5v14M5 12h14',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-9 13h6',
    chevron: 'm9 18 6-6-6-6',
    check: 'm5 12 4 4L19 6',
    close: 'M6 6l12 12M18 6 6 18',
    spark: 'm12 2 1.6 6.4L20 10l-6.4 1.6L12 18l-1.6-6.4L4 10l6.4-1.6L12 2Z',
    whatsapp: 'M20.5 11.8a8.5 8.5 0 0 1-12.6 7.5L3 21l1.7-4.5A8.5 8.5 0 1 1 20.5 11.8ZM8.1 7.5c-.2-.4-.4-.4-.7-.4h-.5c-.2 0-.5.1-.7.4s-.9.9-.9 2.3.9 2.8 1 3 .1.3.4.5c.3.3 1.3 2 3.1 2.7 1.5.6 1.8.5 2.1.5.3 0 1.1-.4 1.2-.8.2-.4.2-.8.2-.9s-.1-.2-.3-.3l-1.2-.6c-.2-.1-.4-.1-.5.1l-.5.6c-.1.2-.3.2-.5.1-.3-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6s0-.4.1-.5l.3-.4c.1-.1.1-.2.2-.4 0-.1 0-.3-.1-.4l-.5-1.2Z',
    mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Zm-6 9a6 6 0 0 0 12 0m-6 6v4m-4 0h8',
    attach: 'm20.5 11.5-8.8 8.8a5 5 0 0 1-7.1-7.1l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-2.8-2.8l8.1-8.1',
    arrows: 'M7 7h12m0 0-3-3m3 3-3 3M17 17H5m0 0 3-3m-3 3 3 3'
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function App() {
  const [user, setUser] = useState(undefined);
  const [language, setLanguage] = useState(() => localStorage.getItem('sahaay-language') || 'en');
  useEffect(() => { restoreUser().then(setUser).catch(() => setUser(null)); }, []);
  useEffect(() => localStorage.setItem('sahaay-language', language), [language]);
  if (user === undefined) return <div className="auth-loading"><div className="brand-mark"><Icon name="spark" size={24}/></div></div>;
  if (!user) return <AuthScreen language={language} setLanguage={setLanguage} onAuthenticated={setUser} />;
  return <Dashboard user={user} language={language} setLanguage={setLanguage} onUserUpdate={async fullName => setUser(await updateUserName(user, fullName))} onLogout={async () => { await signOut(); setUser(null); }} />;
}

function Dashboard({ user, language, setLanguage, onUserUpdate, onLogout }) {
  const [screen, setScreen] = useState('home');
  const [showSetup, setShowSetup] = useState(false);
  const [dealModal, setDealModal] = useState(null);
  const [deals, setDeals] = useState([]);
  const [business, setBusiness] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [workspaceError, setWorkspaceError] = useState('');
  const [toast, setToast] = useState('');
  const [profileMenu, setProfileMenu] = useState(false);
  const [editProfile, setEditProfile] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [whatsappUpdates, setWhatsappUpdates] = useState(() => localStorage.getItem('sahaay-whatsapp-updates') !== 'off');
  const waiting = deals.filter(d => d.status === 'waiting').length;
  const active = deals.filter(d => d.status === 'approved').length;

  useEffect(() => {
    let activeRequest = true;
    loadWorkspace(user.id).then(async workspace => {
      if (!activeRequest) return;
      setBusiness(workspace);
      if (workspace) {
        const [databaseUpdates, databaseMatches] = await Promise.all([loadUpdates(workspace.id), loadMatches(workspace.id)]);
        if (activeRequest) { setUpdates(databaseUpdates); setDeals(databaseMatches); }
      }
    }).catch(error => { if (activeRequest) setWorkspaceError(error.message || 'Could not load your business data.'); }).finally(() => { if (activeRequest) setLoadingWorkspace(false); });
    return () => { activeRequest = false; };
  }, [user.id]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => localStorage.setItem('sahaay-whatsapp-updates', whatsappUpdates ? 'on' : 'off'), [whatsappUpdates]);

  async function decide(id, accept) {
    try {
      const updated = await respondToMatch(id, accept);
      setDeals(all => all.map(deal => deal.id === id ? updated : deal));
      setDealModal(null);
      setToast(accept ? 'Great — we asked their agent for approval too.' : 'No problem. Your agent will keep looking.');
    } catch (error) { setToast(error.message || 'Could not save your decision.'); }
  }
  async function saveBusiness(next) {
    const saved = await saveWorkspace(user.id, business, next);
    setBusiness(saved); setShowSetup(false); setWorkspaceError(''); setToast('Your agent has a clear target now.');
  }

  if (loadingWorkspace) return <div className="auth-loading"><div className="brand-mark"><Icon name="spark" size={24}/></div></div>;
  if (!business) return <RequiredSetup user={user} error={workspaceError} onSave={saveBusiness} />;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Icon name="spark" size={22}/></div><span>Sahaay</span></div>
      <div className="agent-pill"><span className="live-dot"/> Your agent is working</div>
      <nav>
        <Nav icon="home" text={t(language,'home')} active={screen === 'home'} onClick={() => setScreen('home')} />
        <Nav icon="spark" text={t(language,'agent')} active={screen === 'agent'} onClick={() => setScreen('agent')} />
        <Nav icon="target" text={t(language,'target')} active={screen === 'target'} onClick={() => setScreen('target')} />
        <Nav icon="chat" text={t(language,'deals')} count={waiting || null} active={screen === 'deals'} onClick={() => setScreen('deals')} />
        <Nav icon="user" text={t(language,'business')} active={screen === 'business'} onClick={() => setScreen('business')} />
      </nav>
      <div className="sidebar-bottom"><section className={'whatsapp-card ' + (whatsappUpdates ? 'enabled' : '')}><span className="wa-icon"><Icon name="whatsapp" size={19}/></span><span className="wa-copy"><b>{t(language,'whatsapp')}</b><small>{whatsappUpdates ? t(language,'alertsOn') : t(language,'alertsOff')}</small></span><button className="toggle" role="switch" aria-checked={whatsappUpdates} aria-label="Toggle WhatsApp updates" onClick={() => { const next = !whatsappUpdates; setWhatsappUpdates(next); setToast(next ? 'WhatsApp match alerts turned on.' : 'WhatsApp match alerts paused.'); }}><i/></button></section><div className="profile-wrap"><button className="profile" onClick={() => setProfileMenu(open => !open)}><div className="avatar">{(user.fullName || user.phone).slice(0,2).toUpperCase()}</div><span><b>{user.fullName || user.phone}</b><small>{business.name}</small></span><Icon name="chevron" size={15}/></button>{profileMenu && <div className="profile-menu"><button onClick={() => { setEditProfile(true); setProfileMenu(false); }}><Icon name="user" size={16}/> Edit profile</button><button className="logout" onClick={onLogout}><Icon name="close" size={16}/> Log out</button></div>}</div></div>
    </aside>

    <main className="content">
      <header className="topbar"><button className="mobile-brand" onClick={() => setScreen('home')}><div className="brand-mark"><Icon name="spark" size={19}/></div>Sahaay</button><div className="top-actions"><LanguagePicker language={language} setLanguage={setLanguage}/><div className="notification-wrap"><button className="icon-button notification-button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => { setNotificationsOpen(open => !open); setNotificationsRead(true); }}><Icon name="bell" size={20}/>{!notificationsRead && updates.length > 0 && <i/>}</button>{notificationsOpen && <NotificationPanel language={language} updates={updates} onClose={() => setNotificationsOpen(false)} onView={() => { setScreen('deals'); setNotificationsOpen(false); }}/>}</div><button className="new-target" onClick={() => setShowSetup(true)}><Icon name="plus" size={18}/> {t(language,'newTarget')}</button></div></header>
      {screen === 'home' && <Home user={user} business={business} deals={deals} updates={updates} active={active} waiting={waiting} setScreen={setScreen} onOpen={setDealModal} onSetup={() => setShowSetup(true)} />}
      {screen === 'agent' && <AgentChat language={language} business={business} onUpdate={async patch => { const saved = await saveWorkspace(user.id, business, { ...business, ...patch }); setBusiness(saved); setToast('Your agent is now working with the new target.'); }} />}
      {screen === 'target' && <Target business={business} onEdit={() => setShowSetup(true)} />}
      {screen === 'deals' && <Deals deals={deals} onOpen={setDealModal} />}
      {screen === 'business' && <Business business={business} onEdit={() => setShowSetup(true)} />}
    </main>
    <MobileNav language={language} screen={screen} setScreen={setScreen} count={waiting}/>
    {showSetup && <Setup current={business} onSave={saveBusiness} onClose={() => setShowSetup(false)} />}
    {editProfile && <ProfileEdit user={user} business={business} onClose={() => setEditProfile(false)} onSave={async ({ fullName, businessName }) => { await onUserUpdate(fullName); const saved = await saveWorkspace(user.id, business, { ...business, name: businessName }); setBusiness(saved); setEditProfile(false); setToast('Your profile has been updated.'); }} />}
    {dealModal && <DealModal deal={dealModal} onClose={() => setDealModal(null)} onDecide={decide}/>} 
    {toast && <div className="toast"><Icon name="check" size={18}/>{toast}</div>}
  </div>;
}

const Nav = ({icon, text, active, count, onClick}) => <button className={'nav-item ' + (active ? 'active' : '')} onClick={onClick}><Icon name={icon}/><span>{text}</span>{count && <em>{count}</em>}</button>;
function NotificationPanel({ language, updates, onClose, onView }) { return <div className="notification-panel"><div className="notification-head"><b>{t(language,'notifications')}</b><button onClick={onClose}><Icon name="close" size={15}/></button></div>{updates.length ? updates.slice(0, 3).map(update => <article key={update.id}><span className="notice-icon"><Icon name="spark" size={15}/></span><div><b>Agent update</b><p>{update.message}</p><small>{new Date(update.created_at).toLocaleString()}</small></div></article>) : <div className="empty-notifications">No new updates yet.</div>}<button className="notification-action" onClick={onView}>View my deals <Icon name="chevron" size={15}/></button></div> }

function Home({ user, business, deals, updates, active, waiting, setScreen, onOpen, onSetup }) {
  const suggestions = deals.filter(d => d.status !== 'passed').slice(0, 3);
  return <div className="page home-page">
    <section className="hero"><div><span className="eyebrow"><span className="live-dot"/> YOUR AGENT IS ACTIVE</span><h1>Good morning, {(user.fullName || 'there').split(' ')[0]} <span>✦</span></h1><p>I’m finding the right buyers for <b>{business.product.toLowerCase()}</b>. You only need to decide when there’s a good fit.</p></div><div className="hero-art"><div className="orbit o1"/><div className="orbit o2"/><div className="agent-orb"><Icon name="spark" size={38}/></div><span className="float-card c1">Searching buyers</span><span className="float-card c2"><Icon name="check" size={14}/> Checking fit</span></div></section>
    <section className="stats"><Stat value={updates.length} label="Agent updates" icon="target" /><Stat value={waiting} label="Need your decision" icon="chat" warm /><Stat value={active} label="Active conversations" icon="arrows" /></section>
    <section className="section-head"><div><h2>Good matches for you</h2><p>Both people stay private until each side says yes.</p></div><button className="text-link" onClick={() => setScreen('deals')}>See all <Icon name="chevron" size={16}/></button></section>
    <section className="match-grid">{suggestions.length ? suggestions.map(deal => <MatchCard key={deal.id} deal={deal} onOpen={() => onOpen(deal)} />) : <div className="empty-card"><Icon name="spark" size={22}/><b>No matches yet</b><span>Your agent will add verified suggestions here.</span></div>}</section>
    <section className="activity"><div className="section-head"><div><h2>What your agent did today</h2><p>Updates come from your private agent record.</p></div></div><div className="timeline">{updates.length ? updates.map(update => <Activity key={update.id} time={new Date(update.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} text={update.message} done/>) : <div className="empty-timeline">No agent updates yet.</div>}</div></section>
    <button className="help-card" onClick={onSetup}><span className="help-spark"><Icon name="spark" size={21}/></span><span><b>Want different kinds of buyers?</b><small>Tell your agent in simple words</small></span><Icon name="chevron" size={18}/></button>
  </div>;
}
const Stat = ({value, label, icon, warm}) => <div className={'stat ' + (warm ? 'warm' : '')}><span className="stat-icon"><Icon name={icon}/></span><div><b>{value}</b><small>{label}</small></div></div>;
function MatchCard({deal, onOpen}) { const label = deal.status === 'waiting' ? 'Your decision needed' : deal.status === 'approved' ? 'Both agents connected' : 'Agent is checking'; return <article className="match-card"><div className="match-top"><div className="company-icon">{deal.icon}</div><span className={'status ' + deal.status}>{deal.status === 'waiting' && <i/>}{label}</span></div><h3>{deal.company}</h3><p>{deal.person} · {deal.role}</p><div className="fit"><span>Good fit</span><b>{deal.fit}%</b><div><i style={{width: deal.fit + '%'}}/></div></div><button onClick={onOpen}>{deal.status === 'waiting' ? 'See if this feels right' : 'See details'}<Icon name="chevron" size={17}/></button></article> }
function Activity({time, text, done}) { return <div className="activity-row"><time>{time}</time><span className={'activity-dot ' + (done ? 'done' : '')}>{done && <Icon name="check" size={11}/>}</span><p>{text}</p></div> }

function Target({business, onEdit}) { return <div className="page secondary-page"><div className="title-row"><div><span className="eyebrow">MY CURRENT TARGET</span><h1>Here’s what I’m looking for</h1><p>Your agent uses this to find, check and introduce the right people.</p></div><button className="secondary-button" onClick={onEdit}>Edit target</button></div><div className="target-card"><span className="target-illustration"><Icon name="target" size={35}/></span><div><small>I want to sell</small><h2>{business.product}</h2></div><div><small>To</small><h2>{business.target}</h2></div><div><small>Ideal first order</small><h2>{business.volume}</h2></div></div><div className="simple-steps"><h2>How your agent works</h2><p>You don’t need to learn sales. Just approve people you like.</p><div><Step n="1" title="Looks for good people" copy="It searches for businesses matching your target."/><Step n="2" title="Checks they are genuine" copy="It verifies the business before showing you."/><Step n="3" title="Asks both sides" copy="Contact details stay private until both say yes."/></div></div></div> }
const Step = ({n,title,copy}) => <article><b>{n}</b><h3>{title}</h3><p>{copy}</p></article>;
function Deals({deals, onOpen}) { return <div className="page secondary-page"><div className="title-row"><div><span className="eyebrow">PRIVATE INTRODUCTIONS</span><h1>Your deal suggestions</h1><p>Only a mutual yes opens a conversation.</p></div></div><div className="deal-list">{deals.length ? deals.map(d => <article className="deal-row" key={d.id}><div className="company-icon">{d.icon}</div><div className="deal-info"><h3>{d.company}</h3><p>{d.person} · {d.city} · {d.time}</p></div><div className="deal-fit"><b>{d.fit}%</b><small>good fit</small></div><span className={'status ' + d.status}>{d.status === 'passed' ? 'Passed' : d.status === 'approved' ? 'Connected' : d.status === 'reviewing' ? 'Checking' : 'Needs you'}</span><button className="row-button" onClick={() => onOpen(d)}>{d.status === 'waiting' ? 'Decide' : 'View'}</button></article>) : <div className="empty-card"><Icon name="chat" size={22}/><b>No deal suggestions yet</b><span>Verified introductions will appear here.</span></div>}</div></div> }
function Business({business, onEdit}) { return <div className="page secondary-page"><div className="title-row"><div><span className="eyebrow">MY BUSINESS</span><h1>{business.name}</h1><p>This is the short story your agent uses when it introduces you.</p></div><button className="secondary-button" onClick={onEdit}>Edit details</button></div><div className="business-card"><div className="big-avatar">{business.name.slice(0,2).toUpperCase()}</div><div><h2>{business.name}</h2><p>{business.product}</p><span>Profile checked by you</span></div></div><div className="tip"><Icon name="spark" size={22}/><div><h3>Keep it simple</h3><p>A clear product and buyer type helps your agent find better people, faster.</p></div></div></div> }
function LanguagePicker({ language, setLanguage }) { return <label className="language-picker"><span>अ</span><select aria-label="Choose language" value={language} onChange={event => setLanguage(event.target.value)}>{Object.entries(languages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label> }
function MobileNav({language,screen,setScreen,count}) { return <nav className="mobile-nav"><Nav icon="home" text={t(language,'home')} active={screen==='home'} onClick={() => setScreen('home')}/><Nav icon="spark" text={t(language,'agent')} active={screen==='agent'} onClick={() => setScreen('agent')}/><Nav icon="chat" text={t(language,'deals')} count={count||null} active={screen==='deals'} onClick={() => setScreen('deals')}/><Nav icon="user" text={t(language,'business')} active={screen==='business'} onClick={() => setScreen('business')}/></nav> }
function AgentChat({ language, business, onUpdate }) {
  const [messages, setMessages] = useState([{ id: 1, from: 'agent', text: agentMessage(language, 'welcome', business) }]);
  const [input, setInput] = useState('');
  const [draft, setDraft] = useState(null);
  const [listening, setListening] = useState(false);
  const fileInput = useRef(null);
  const recognition = useRef(null);
  function addAgent(text) { setMessages(all => [...all, { id: `${Date.now()}-${Math.random()}`, from: 'agent', text }]); }
  function startEdit(field) {
    setDraft({ ...business, focus: field });
    addAgent(field === 'product' ? 'Tell me what you want to sell now. I will update your target after you review it.' : field === 'target' ? 'Tell me which buyer you want now. I will show you the change before I use it.' : 'Sure. Update the details below and I will adjust my search.');
  }
  function send(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages(all => [...all, { id: `${Date.now()}-${Math.random()}`, from: 'user', text }]);
    setInput('');
    const lower = text.toLowerCase();
    if (lower.includes('pause') || lower.includes('stop looking')) {
      addAgent('Okay. I will pause new introductions. Your existing private deals will stay safe.');
    } else if (lower.includes('status') || lower.includes('what did you') || lower.includes('update')) {
      addAgent('Today I checked 24 possible buyers, found 3 good fits, and am verifying one more. You only need to decide when I show a match.');
    } else if (lower.includes('sell') || lower.includes('product') || lower.includes('buyer') || lower.includes('target') || lower.includes('change') || lower.includes('new')) {
      const suggested = understandChange(text, business);
      setDraft({ ...business, ...suggested, focus: suggested.product ? 'product' : 'target' });
      addAgent('I understood that you may want to change your target. Please check the details below, then press “Use this target” if they are right.');
    } else {
      addAgent('I can help with that. You can say things like “find grocery stores in Delhi”, “I want to sell mango pickle”, or “what is my status?”');
    }
  }
  function applyDraft() {
    const { name, product, target, volume } = draft;
    onUpdate({ name, product, target, volume });
    setDraft(null);
    addAgent(`Done. I will now look for ${target.toLowerCase()} for ${product.toLowerCase()}. I will only bring you people who look genuine.`);
  }
  function toggleVoice() {
    if (listening) { recognition.current?.stop(); return; }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { addAgent('Voice typing is not available in this browser. You can type your message or use Chrome on mobile.'); return; }
    const speech = new SpeechRecognition();
    recognition.current = speech;
    speech.lang = speechLocales[language] || 'en-IN'; speech.interimResults = false; speech.maxAlternatives = 1;
    speech.onstart = () => setListening(true);
    speech.onend = () => setListening(false);
    speech.onerror = () => { setListening(false); addAgent('I could not hear that clearly. Please try again or type your message.'); };
    speech.onresult = event => setInput(current => `${current}${current ? ' ' : ''}${event.results[0][0].transcript}`);
    speech.start();
  }
  function addFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessages(all => [...all, { id: `${Date.now()}-${Math.random()}`, from: 'user', text: `Shared a file: ${file.name}`, file: true }]);
    addAgent(`Thanks, I can see “${file.name}”. File storage and document reading will turn on when your Supabase Storage is connected. For now, tell me in one sentence what you want me to change.`);
    event.target.value = '';
  }
  return <div className="page agent-page"><div className="agent-title"><div><span className="eyebrow"><span className="live-dot"/> ONLY YOU CAN SEE THIS CHAT</span><h1>{t(language,'talk')}</h1><p>{t(language,'talkSub')}</p></div><div className="private-chip"><Icon name="user" size={15}/> {t(language,'private')}</div></div><section className="chat-shell"><header><div className="agent-mini"><div className="agent-mini-icon"><Icon name="spark" size={19}/></div><span><b>Sahaay Agent</b><small><i/> Working for {business.name}</small></span></div><span className="chat-status">{t(language,'online')}</span></header><div className="chat-history">{messages.map(message => <div key={message.id} className={'bubble-row ' + message.from}><div className={'bubble ' + (message.file ? 'file-bubble' : '')}>{message.file && <Icon name="attach" size={15}/>} {message.text}</div></div>)}{draft && <div className="target-editor"><div className="editor-heading"><span><Icon name="spark" size={17}/></span><div><b>{t(language,'check')}</b><small>{t(language,'control')}</small></div></div><label>{t(language,'sell')}<input value={draft.product} autoFocus={draft.focus === 'product'} onChange={e => setDraft({ ...draft, product: e.target.value })}/></label><label>{t(language,'find')}<input value={draft.target} autoFocus={draft.focus === 'target'} onChange={e => setDraft({ ...draft, target: e.target.value })}/></label><label>{t(language,'order')}<input value={draft.volume} onChange={e => setDraft({ ...draft, volume: e.target.value })}/></label><div className="editor-actions"><button onClick={() => setDraft(null)}>{t(language,'keep')}</button><button onClick={applyDraft}><Icon name="check" size={16}/> {t(language,'use')}</button></div></div>}</div><div className="chat-suggestions"><button onClick={() => startEdit('target')}>{t(language,'buyer')}</button><button onClick={() => startEdit('product')}>{t(language,'product')}</button><button onClick={() => { setInput('What is my status?'); }}>{t(language,'status')}</button></div><form className="chat-compose" onSubmit={send}><input ref={fileInput} className="file-picker" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={addFile}/><button className="compose-tool" type="button" aria-label={t(language,'upload')} title={t(language,'upload')} onClick={() => fileInput.current?.click()}><Icon name="attach" size={19}/></button><input value={input} onChange={e => setInput(e.target.value)} placeholder={listening ? t(language,'listening') : t(language,'write')}/><button className={'compose-tool microphone ' + (listening ? 'listening' : '')} type="button" aria-label={t(language,'speak')} title={t(language,'speak')} onClick={toggleVoice}><Icon name="mic" size={18}/></button><button className="send-button" aria-label="Send message"><Icon name="chevron" size={20}/></button></form></section></div>;
}
function understandChange(text, business) {
  const suggested = {};
  const product = text.match(/(?:sell|selling|product(?: is|:)?|new product(?: is|:)?)\s+(.+?)(?=\s+(?:to|for|in)\s+|$)/i);
  const target = text.match(/(?:find|buyer(?:s)?(?: are|:)?|target(?: is|:)?|to|for)\s+(.+)$/i);
  if (product?.[1] && product[1].length > 2) suggested.product = product[1].trim();
  if (target?.[1] && target[1].length > 2) suggested.target = target[1].trim();
  return Object.keys(suggested).length ? suggested : { target: business.target };
}
function AuthScreen({ language, setLanguage, onAuthenticated }) {
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(!usingSupabaseAuth);
  async function sendCode(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { const sent = await requestOtp(phone); setVerifiedPhone(sent.phone); setDemo(sent.demo); setStep('code'); }
    catch (err) { setError(err.message || 'Could not send a code. Please try again.'); }
    finally { setBusy(false); }
  }
  async function checkCode(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { onAuthenticated(await verifyOtp(verifiedPhone, code)); }
    catch (err) { setError(err.message || 'That code is not correct.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><div className="auth-top"><div className="brand"><div className="brand-mark"><Icon name="spark" size={22}/></div><span>Sahaay</span></div><LanguagePicker language={language} setLanguage={setLanguage}/></div><section className="auth-card">{step === 'phone' ? <form onSubmit={sendCode}><span className="eyebrow">WELCOME</span><h1>{t(language,'welcome')}</h1><p>{t(language,'login')}</p><label className="phone-label">{t(language,'number')}<div className="phone-input"><span>+91</span><input autoFocus inputMode="numeric" autoComplete="tel-national" maxLength="10" placeholder="10-digit mobile number" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g,''))}/></div></label>{error && <p className="form-error">{error}</p>}<button className="primary-button auth-button" disabled={busy}>{busy ? 'Sending…' : t(language,'send')} <Icon name="chevron" size={17}/></button>{!usingSupabaseAuth && <p className="demo-notice"><Icon name="spark" size={15}/> Demo mode: no SMS is sent. Use <b>123456</b> on the next screen.</p>}</form> : <form onSubmit={checkCode}><button className="back-button" type="button" onClick={() => setStep('phone')}>‹ Change number</button><span className="eyebrow">ONE MORE STEP</span><h1>Enter the code</h1><p>We sent a 6-digit code to <b>{verifiedPhone}</b>.</p><label className="phone-label">6-digit code<input className="code-input" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength="6" placeholder="• • • • • •" value={code} onChange={e => setCode(e.target.value.replace(/\D/g,''))}/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button auth-button" disabled={busy}>{busy ? 'Checking…' : 'Continue to my agent'} <Icon name="check" size={17}/></button>{demo && <p className="demo-notice"><Icon name="spark" size={15}/> Demo code: <b>123456</b></p>}</form>}<div className="auth-safety"><Icon name="check" size={17}/><span>Your number is private. We never show it to a buyer without your approval.</span></div></section><div className="auth-orbit"><div className="agent-orb"><Icon name="spark" size={39}/></div></div></main>;
}
function RequiredSetup({ user, error, onSave }) {
  const [form, setForm] = useState({ name: '', product: '', target: '', volume: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(error);
  const set = key => event => setForm({ ...form, [key]: event.target.value });
  async function submit(event) {
    event.preventDefault(); setFormError(''); setSaving(true);
    try { await onSave(form); }
    catch (saveError) { setFormError(saveError.message || 'Could not save your details. Please try again.'); setSaving(false); }
  }
  return <main className="required-setup"><div className="brand"><div className="brand-mark"><Icon name="spark" size={22}/></div><span>Sahaay</span></div><form className="setup-modal required-form" onSubmit={submit}><span className="eyebrow">ONE SHORT SETUP</span><h2>Tell your agent who to find</h2><p>We need these details before your agent can start. They are saved to your private account.</p><label>Your business name<input value={form.name} onChange={set('name')} required placeholder="Example: Asha Foods"/></label><label>What do you sell?<input value={form.product} onChange={set('product')} required placeholder="Example: Handmade snacks"/></label><label>Who do you want to reach?<input value={form.target} onChange={set('target')} required placeholder="Example: Grocery shops in Pune"/></label><label>Good first order size<input value={form.volume} onChange={set('volume')} required placeholder="Example: 200 packs"/></label>{formError && <p className="form-error">{formError}</p>}<button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save and start my agent'} <Icon name="spark" size={18}/></button><small className="setup-phone">Account: {user.phone || 'Demo account'}</small></form></main>;
}
function Setup({current,onSave,onClose}) { const [form,setForm] = useState(current); const set = k => e => setForm({...form,[k]:e.target.value}); return <div className="modal-backdrop"><form className="setup-modal" onSubmit={e => {e.preventDefault();onSave(form)}}><button type="button" className="close" onClick={onClose}><Icon name="close"/></button><span className="eyebrow">TELL YOUR AGENT</span><h2>Who should I find for you?</h2><p>Write in your own words. We’ll keep it simple.</p><label>Your business name<input value={form.name} onChange={set('name')} required/></label><label>What do you sell?<input value={form.product} onChange={set('product')} required/></label><label>Who do you want to reach?<input value={form.target} onChange={set('target')} required/></label><label>Good first order size<input value={form.volume} onChange={set('volume')} required/></label><button className="primary-button">Save & start looking <Icon name="spark" size={18}/></button></form></div> }
function ProfileEdit({ user, business, onClose, onSave }) {
  const [fullName, setFullName] = useState(user.fullName || '');
  const [businessName, setBusinessName] = useState(business.name);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setSaving(true);
    try { await onSave({ fullName, businessName }); }
    catch (err) { setError(err.message || 'Could not save your profile.'); setSaving(false); }
  }
  return <div className="modal-backdrop"><form className="setup-modal profile-edit" onSubmit={submit}><button type="button" className="close" onClick={onClose}><Icon name="close"/></button><span className="eyebrow">YOUR PROFILE</span><h2>Update your details</h2><p>Your mobile number is your secure login, so it cannot be changed here.</p><label>Your name<input value={fullName} onChange={e => setFullName(e.target.value)} required/></label><label>Business name<input value={businessName} onChange={e => setBusinessName(e.target.value)} required/></label><label>Mobile number<input value={user.phone} disabled/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <Icon name="check" size={18}/></button></form></div>
}
function DealModal({deal,onClose,onDecide}) { const waiting = deal.status === 'waiting'; return <div className="modal-backdrop"><div className="deal-modal"><button className="close" onClick={onClose}><Icon name="close"/></button><div className="modal-company"><div className="company-icon large">{deal.icon}</div><div><span className="eyebrow">POSSIBLE BUYER</span><h2>{deal.company}</h2><p>{deal.city}</p></div></div><div className="confidence"><span>Why your agent likes this</span><b>{deal.fit}% fit</b><div><i style={{width:deal.fit+'%'}}/></div></div><p className="deal-note">“{deal.note}”</p><div className="privacy-note"><Icon name="user" size={18}/><span><b>Your details are still private.</b> We’ll only introduce you if their agent and you both say yes.</span></div>{waiting ? <><h3>Does this feel like a buyer you want?</h3><div className="decision"><button className="pass" onClick={() => onDecide(deal.id,false)}><Icon name="close"/> Not for me</button><button className="interested" onClick={() => onDecide(deal.id,true)}><Icon name="check"/> Yes, I’m interested</button></div></> : <button className="primary-button full" onClick={onClose}>Okay, got it</button>}</div></div> }

createRoot(document.getElementById('root')).render(<App />);
