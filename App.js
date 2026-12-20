import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform,
  Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View, Keyboard
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';

const API_URL = (process.env.EXPO_PUBLIC_LOGICX_API_URL || 'https://logicx-api-ift9.onrender.com').replace(/\/$/, '');
const STORAGE_KEY = 'logicx.conversations.v1';
const C = {
  bg: '#050B1B', panel: 'rgba(14,32,65,0.92)', line: 'rgba(129,198,255,0.18)',
  text: '#F3F8FF', muted: '#9DB2D1', blue: '#53B9FF', cyan: '#73E4FF',
  user: '#174B86', green: '#75E4BE'
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const titleFor = (s) => (s.trim().replace(/\s+/g, ' ').slice(0, 34) || 'Neuer Chat');

async function request(path, options) {
  if (!API_URL) throw new Error('Der LogicX-Server ist noch nicht in der App-Konfiguration eingetragen.');
  let response;
  try {
    response = await fetch(API_URL + path, {
      ...(options || {}),
      headers: { 'Content-Type': 'application/json', ...((options && options.headers) || {}) }
    });
  } catch {
    throw new Error('Keine Verbindung zum LogicX-Server. Bitte prüfe deine Internetverbindung.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Der Server hat einen Fehler gemeldet.');
  return data;
}

function Brand() {
  return (
    <View style={styles.brand}>
      <LinearGradient colors={['#9AF0FF', '#258BFF', '#4358FF']} style={styles.logo}>
        <Text style={styles.logoText}>X</Text>
      </LinearGradient>
      <View>
        <Text style={styles.brandName}>Logic<Text style={{ color: C.cyan }}>X</Text></Text>
        <Text style={styles.brandTag}>DEIN KI-ASSISTENT</Text>
      </View>
    </View>
  );
}

function Pill({ children, color = C.blue }) {
  return <View style={[styles.pill, { borderColor: color + '55', backgroundColor: color + '1B' }]}><Text style={[styles.pillText, { color }]}>{children}</Text></View>;
}

export default function App() {
  const [screen, setScreen] = useState('chat');
  const [chats, setChats] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [service, setService] = useState({ loading: true, configured: false, model: 'Gemini' });
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const saved = raw ? JSON.parse(raw) : [];
        if (Array.isArray(saved)) setChats(saved);
      } catch { setChats([]); }
      finally { setLoaded(true); }
      checkService();
    })();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(chats)).catch(() => {});
  }, [chats, loaded]);

  useEffect(() => {
    if (messages.length) listRef.current?.scrollToEnd?.({ animated: true });
  }, [messages, busy]);

  async function checkService() {
    try {
      const result = await request('/api/status');
      setService({ loading: false, configured: result.configured === true, model: result.model || 'Gemini' });
    } catch (error) {
      setService({ loading: false, configured: false, model: 'Gemini', error: error.message });
    }
  }

  function saveChat(nextMessages, existingId = chatId) {
    const id = existingId || uid();
    const first = nextMessages.find((m) => m.role === 'user');
    const old = chats.find((c) => c.id === id);
    const entry = {
      id,
      title: old?.title && old.title !== 'Neuer Chat' ? old.title : titleFor(first?.content || ''),
      messages: nextMessages,
      updatedAt: new Date().toISOString()
    };
    setChatId(id);
    setMessages(nextMessages);
    setChats((previous) => [entry, ...previous.filter((c) => c.id !== id)].slice(0, 80));
  }

  function newChat() {
    Keyboard.dismiss();
    setChatId(null);
    setMessages([]);
    setDraft('');
    setScreen('chat');
  }

  function openChat(chat) {
    setChatId(chat.id);
    setMessages(chat.messages || []);
    setScreen('chat');
  }

  async function send(textValue) {
    const content = (textValue === undefined ? draft : textValue).trim();
    if (!content || busy) return;
    if (!service.configured) {
      Alert.alert('LogicX ist noch nicht bereit', service.error || 'Der Betreiber muss den Gemini-Schlüssel als geheime Servervariable hinterlegen.');
      return;
    }
    Keyboard.dismiss();
    setDraft('');
    setBusy(true);
    const userMessage = { id: uid(), role: 'user', content };
    const next = [...messages, userMessage];
    const targetChatId = chatId || uid();
    saveChat(next, targetChatId);
    try {
      const result = await request('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: next.map((m) => ({ role: m.role, content: m.content })),
          webSearch: false
        })
      });
      saveChat([...next, { id: uid(), role: 'assistant', content: result.content || 'Keine Antwort erhalten.' }], targetChatId);
    } catch (error) {
      saveChat([...next, { id: uid(), role: 'assistant', content: 'Das hat gerade nicht funktioniert: ' + error.message, isError: true }], targetChatId);
    } finally {
      setBusy(false);
      checkService();
    }
  }

  function clearChats() {
    Alert.alert('Alle Chats löschen?', 'Die auf diesem Gerät gespeicherten Unterhaltungen werden entfernt.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: async () => {
        setChats([]); setMessages([]); setChatId(null);
        await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
      }}
    ]);
  }

  return (
    <LinearGradient colors={['#040918', '#071632', '#09244A', '#061126']} locations={[0, 0.38, 0.72, 1]} style={styles.root}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Pressable onPress={() => setScreen('chat')}><Brand /></Pressable>
          <View style={styles.headerActions}>
            <Pressable style={styles.iconButton} onPress={newChat}><Text style={styles.iconText}>＋</Text></Pressable>
            <Pressable style={styles.iconButton} onPress={() => setScreen('history')}><Text style={styles.iconText}>☷</Text></Pressable>
            <Pressable style={styles.iconButton} onPress={() => setScreen('settings')}><Text style={styles.iconText}>⚙</Text></Pressable>
          </View>
        </View>

        {screen === 'chat' && (
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {messages.length === 0 ? (
              <ScrollView contentContainerStyle={styles.welcome} keyboardShouldPersistTaps="handled">
                <View style={styles.orb}><Text style={styles.orbX}>X</Text></View>
                <Text style={styles.welcomeTitle}>Womit kann ich dir helfen?</Text>
                <Text style={styles.welcomeSub}>Frag LogicX alles, was dich interessiert.</Text>
                <View style={styles.statusLine}>
                  <Pill color={service.configured ? C.green : '#E8B86C'}>{service.loading ? 'VERBINDE…' : service.configured ? 'KI BEREIT' : 'EINRICHTUNG AUSSTEHEND'}</Pill>
                  <Text style={styles.modelText}>{service.model}</Text>
                </View>
                <View style={styles.promptGrid}>
                  {[
                    ['✦', 'Erkläre mir ein schwieriges Thema'],
                    ['⌘', 'Hilf mir, eine Idee zu planen'],
                    ['↗', 'Schreibe einen klaren Text'],
                    ['◎', 'Gib mir neue Lernimpulse']
                  ].map(([icon, label]) => (
                    <Pressable key={label} style={styles.prompt} onPress={() => send(label)}>
                      <Text style={styles.promptIcon}>{icon}</Text><Text style={styles.promptText}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                {!service.configured && <Text style={styles.hint}>{service.error || 'Der Server wird noch eingerichtet. Sobald Gemini verbunden ist, kannst du chatten.'}</Text>}
              </ScrollView>
            ) : (
              <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.messageList}
                renderItem={({ item }) => (
                  <View style={[styles.messageRow, item.role === 'user' && styles.messageRowUser]}>
                    {item.role !== 'user' && <View style={styles.assistantMark}><Text style={styles.assistantMarkText}>X</Text></View>}
                    <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.aiBubble]}>
                      <Text style={[styles.messageText, item.isError && { color: '#FFB7BF' }]}>{item.content}</Text>
                    </View>
                  </View>
                )}
                ListFooterComponent={busy ? <View style={styles.thinking}><ActivityIndicator color={C.cyan} /><Text style={styles.thinkingText}>LogicX denkt nach…</Text></View> : null}
              />
            )}
            <View style={styles.composerWrap}>
              <View style={styles.composer}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Nachricht an LogicX…"
                  placeholderTextColor="#7E96B9"
                  style={styles.input}
                  multiline
                  maxLength={12000}
                  editable={!busy}
                  onSubmitEditing={() => send()}
                  returnKeyType="send"
                />
                <Pressable disabled={!draft.trim() || busy} onPress={() => send()} style={[styles.sendButton, (!draft.trim() || busy) && { opacity: 0.45 }]}>
                  {busy ? <ActivityIndicator color="#06152E" /> : <Text style={styles.sendText}>↑</Text>}
                </Pressable>
              </View>
              <Text style={styles.disclaimer}>LogicX kann Fehler machen. Prüfe wichtige Informationen.</Text>
            </View>
          </KeyboardAvoidingView>
        )}

        {screen === 'history' && (
          <View style={styles.page}>
            <Text style={styles.pageTitle}>Deine Chats</Text>
            <Text style={styles.pageSub}>Deine Unterhaltungen bleiben lokal auf diesem Gerät.</Text>
            <FlatList
              data={chats}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingBottom: 24 }}
              ListEmptyComponent={<Text style={styles.empty}>Noch keine Unterhaltungen vorhanden.</Text>}
              renderItem={({ item }) => (
                <Pressable style={styles.historyCard} onPress={() => openChat(item)}>
                  <View style={styles.historyIcon}><Text style={{ color: C.cyan, fontSize: 18 }}>✦</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.historyDate}>{new Date(item.updatedAt).toLocaleString('de-DE')}</Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.secondaryButton} onPress={clearChats}><Text style={styles.secondaryButtonText}>Alle Chats löschen</Text></Pressable>
          </View>
        )}

        {screen === 'settings' && (
          <ScrollView style={styles.page} contentContainerStyle={{ paddingBottom: 28 }}>
            <Text style={styles.pageTitle}>Einstellungen</Text>
            <Text style={styles.pageSub}>Informationen zu LogicX und deinem KI-Zugang.</Text>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Verbindungsstatus</Text>
              <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>
                <Pill color={service.configured ? C.green : '#E8B86C'}>{service.loading ? 'WIRD GEPRÜFT' : service.configured ? 'GEMINI VERBUNDEN' : 'NOCH NICHT EINGERICHTET'}</Pill>
              </View>
              <Text style={styles.cardText}>{service.error || ('Modell: ' + service.model)}</Text>
              <Pressable onPress={checkService} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Verbindung erneut prüfen</Text></Pressable>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Datenschutz</Text>
              <Text style={styles.cardText}>Deine Chatverläufe werden lokal auf deinem Gerät gespeichert. Zum Antworten werden Nachrichten an den LogicX-Server und von dort an Google Gemini übertragen. Der Gemini-Schlüssel bleibt auf dem Server.</Text>
              <Text style={styles.cardText}>Die kostenlose Version hat keine Live-Websuche. Antworten können daher veraltet sein.</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>LogicX</Text>
              <Text style={styles.cardText}>Version 1.0.0 · Ein unabhängiger KI-Assistent.</Text>
            </View>
          </ScrollView>
        )}

        <View style={styles.bottomBar}>
          <Pressable onPress={() => setScreen('chat')} style={styles.tab}><Text style={[styles.tabIcon, screen === 'chat' && styles.tabActive]}>✦</Text><Text style={[styles.tabLabel, screen === 'chat' && styles.tabActive]}>Chat</Text></Pressable>
          <Pressable onPress={() => setScreen('history')} style={styles.tab}><Text style={[styles.tabIcon, screen === 'history' && styles.tabActive]}>☷</Text><Text style={[styles.tabLabel, screen === 'history' && styles.tabActive]}>Verlauf</Text></Pressable>
          <Pressable onPress={() => setScreen('settings')} style={styles.tab}><Text style={[styles.tabIcon, screen === 'settings' && styles.tabActive]}>⚙</Text><Text style={[styles.tabLabel, screen === 'settings' && styles.tabActive]}>Einstellungen</Text></Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: { minHeight: 62, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: C.line },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logo: { width: 35, height: 35, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#061329', fontSize: 24, fontWeight: '900' },
  brandName: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: 0.2 },
  brandTag: { color: '#7D9DC6', fontSize: 7, letterSpacing: 1.8, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 36, height: 36, borderRadius: 11, borderColor: C.line, borderWidth: 1, backgroundColor: 'rgba(18,42,80,0.6)', alignItems: 'center', justifyContent: 'center' },
  iconText: { color: '#CDE8FF', fontSize: 21 },
  welcome: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 28 },
  orb: { width: 88, height: 88, borderRadius: 44, borderWidth: 1, borderColor: 'rgba(126,223,255,0.45)', backgroundColor: 'rgba(38,135,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  orbX: { color: '#8CEAFF', fontSize: 47, fontWeight: '200', textShadowColor: '#2B8DFF', textShadowRadius: 18 },
  welcomeTitle: { color: C.text, fontSize: 26, fontWeight: '700', textAlign: 'center' },
  welcomeSub: { color: C.muted, fontSize: 13, textAlign: 'center', marginTop: 9 },
  statusLine: { alignItems: 'center', gap: 7, marginTop: 18 },
  pill: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  modelText: { color: '#7E97B9', fontSize: 10 },
  promptGrid: { width: '100%', maxWidth: 440, flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 26 },
  prompt: { width: '48%', flexGrow: 1, minHeight: 88, borderRadius: 15, borderWidth: 1, borderColor: C.line, backgroundColor: 'rgba(15,34,69,0.78)', padding: 13, justifyContent: 'space-between' },
  promptIcon: { color: C.cyan, fontSize: 19 },
  promptText: { color: '#C7D9F0', fontSize: 11, fontWeight: '600', lineHeight: 16, marginTop: 8 },
  hint: { color: '#E8C994', backgroundColor: 'rgba(230,177,92,0.10)', borderWidth: 1, borderColor: 'rgba(230,177,92,0.22)', borderRadius: 12, padding: 12, marginTop: 20, fontSize: 11, lineHeight: 17 },
  composerWrap: { paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9, borderTopColor: C.line, borderTopWidth: 1, backgroundColor: 'rgba(4,12,29,0.55)' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: 'rgba(19,39,73,0.94)', borderRadius: 21, borderWidth: 1, borderColor: 'rgba(112,177,243,0.28)', paddingLeft: 14, paddingRight: 7, paddingVertical: 6, minHeight: 52 },
  input: { flex: 1, maxHeight: 120, minHeight: 38, paddingTop: 9, paddingBottom: 7, color: C.text, fontSize: 14 },
  sendButton: { width: 39, height: 39, borderRadius: 13, backgroundColor: C.cyan, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  sendText: { color: '#06152E', fontSize: 25, fontWeight: '800', lineHeight: 28 },
  disclaimer: { color: '#6F88A7', fontSize: 9, textAlign: 'center', marginTop: 7 },
  messageList: { paddingHorizontal: 13, paddingTop: 17, paddingBottom: 20 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14, gap: 8 },
  messageRowUser: { justifyContent: 'flex-end' },
  assistantMark: { width: 25, height: 25, borderRadius: 9, backgroundColor: '#2C8ED8', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  assistantMarkText: { color: '#05172D', fontWeight: '900', fontSize: 13 },
  bubble: { maxWidth: '86%', paddingHorizontal: 13, paddingVertical: 11, borderRadius: 16 },
  userBubble: { backgroundColor: C.user, borderTopRightRadius: 5, borderColor: 'rgba(109,191,255,0.24)', borderWidth: 1 },
  aiBubble: { backgroundColor: 'rgba(15,32,63,0.94)', borderTopLeftRadius: 5, borderColor: C.line, borderWidth: 1 },
  messageText: { color: '#E8F2FF', fontSize: 14, lineHeight: 21 },
  thinking: { flexDirection: 'row', gap: 8, alignItems: 'center', marginLeft: 34, marginBottom: 16 },
  thinkingText: { color: C.muted, fontSize: 12 },
  page: { flex: 1, paddingHorizontal: 18, paddingTop: 24 },
  pageTitle: { color: C.text, fontSize: 25, fontWeight: '700' },
  pageSub: { color: C.muted, fontSize: 12, marginTop: 7, marginBottom: 18, lineHeight: 18 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 55, fontSize: 13 },
  historyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, marginBottom: 9, gap: 11 },
  historyIcon: { width: 37, height: 37, borderRadius: 12, backgroundColor: 'rgba(57,141,227,0.19)', alignItems: 'center', justifyContent: 'center' },
  historyTitle: { color: C.text, fontSize: 13, fontWeight: '600' },
  historyDate: { color: '#829BBE', fontSize: 10, marginTop: 4 },
  chevron: { color: '#79A5D7', fontSize: 24 },
  card: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 17, padding: 15, marginBottom: 12 },
  cardTitle: { color: C.text, fontSize: 15, fontWeight: '700' },
  cardText: { color: C.muted, fontSize: 11, lineHeight: 17, marginTop: 10 },
  secondaryButton: { backgroundColor: 'rgba(19,43,82,0.75)', borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', marginTop: 12, marginBottom: 12 },
  secondaryButtonText: { color: '#B6D4F5', fontWeight: '700', fontSize: 12 },
  bottomBar: { height: Platform.OS === 'ios' ? 70 : 61, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: 'rgba(4,11,26,0.94)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabIcon: { color: '#6884A9', fontSize: 18 },
  tabLabel: { color: '#7289A8', fontSize: 9, fontWeight: '600' },
  tabActive: { color: C.cyan }
});
