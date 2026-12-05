import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';

const origin = 'https://manager-sl.ru';
const start = { uri: origin + '/portal/dashboard/' };
function isPortal(uri: string) {
  try { return new URL(uri).origin === origin; } catch { return false; }
}

function openExternal(uri: string) {
  if (/^(https?:|tel:|mailto:)/i.test(uri)) void Linking.openURL(uri).catch(() => {});
}

export default function PortalApp() {
  const web = useRef<WebView>(null);
  const back = useRef(false);
  const [failed, setFailed] = useState(false);
  const [instance, setInstance] = useState(0);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!failed && back.current) { web.current?.goBack(); return true; }
      return false;
    });
    return () => listener.remove();
  }, [failed]);

  return <SafeAreaProvider><SafeAreaView style={styles.screen}>
    <StatusBar style="dark" />
    {failed ? <View style={styles.center}>
      <Text accessibilityRole="header" style={styles.title}>Не удалось открыть ManagerSL</Text>
      <Text>Проверьте подключение к интернету.</Text>
      <Pressable accessibilityRole="button" style={styles.button} onPress={() => {
        back.current = false; setInstance(instance + 1); setFailed(false);
      }}><Text style={{color: 'white'}}>Открыть рабочий кабинет</Text></Pressable>
    </View> : <WebView key={instance} ref={web} source={start}
      applicationNameForUserAgent="ManagerSLApp/2.5" cacheEnabled domStorageEnabled sharedCookiesEnabled
      originWhitelist={['*']} thirdPartyCookiesEnabled={false} mixedContentMode="never" allowFileAccess={false}
      onShouldStartLoadWithRequest={request => {
        if (isPortal(request.url) || request.url === 'about:blank') return true;
        openExternal(request.url); return false;
      }}
      onOpenWindow={({nativeEvent}) => {
        if (isPortal(nativeEvent.targetUrl)) web.current?.injectJavaScript('location.assign(' + JSON.stringify(nativeEvent.targetUrl) + ');true;');
        else openExternal(nativeEvent.targetUrl);
      }}
      onNavigationStateChange={state => { back.current = state.canGoBack; }}
      onError={() => setFailed(true)}
      onRenderProcessGone={() => setFailed(true)}
      onContentProcessDidTerminate={() => setFailed(true)}
      startInLoadingState renderLoading={() => <View style={[StyleSheet.absoluteFill,styles.center]}><ActivityIndicator size="large" /></View>}
      style={{ flex: 1 }} />
    }
  </SafeAreaView></SafeAreaProvider>;
}
const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#fff'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14, padding: 20, backgroundColor: '#fff'},
  title: {fontWeight: '700', fontSize: 20, textAlign: 'center'},
  button: {padding: 14, backgroundColor: '#19334d', borderRadius: 10},
});
