import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import MapView, { Marker, Circle, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import * as Localization from 'expo-localization';

const GEOFENCING_TASK_NAME = 'TOURIST_MANNER_GEOFENCING';

interface MannerSpot {
  id: string;
  latitude: number;
  longitude: number;
  radius: number;
  messages: {
    en: { title: string; body: string };
    zh: { title: string; body: string };
    ko: { title: string; body: string };
    ja: { title: string; body: string };
  };
}

const MANNER_SPOTS: MannerSpot[] = [
  {
    id: 'dotonbori',
    latitude: 34.6687,
    longitude: 135.5013,
    radius: 150,
    messages: {
      en: {
        title: '📍 Dotonbori Area Guide',
        body: 'Street smoking is prohibited here. Please use designated smoking areas and take your trash with you!',
      },
      zh: {
        title: '📍 道顿堀区域提示',
        body: '此处禁止边走边吸烟。请前往指定吸烟区，并请随身带走垃圾！',
      },
      ko: {
        title: '📍 도톤보리 구역 안내',
        body: '이 구역은 길거리 흡연이 금지되어 있습니다. 지정된 흡연구역을 이용해 주세요!',
      },
      ja: {
        title: '📍 道頓堀エリア案内（テスト）',
        body: 'ここは路上喫煙禁止エリアです。指定の喫煙所をご利用ください。',
      },
    },
  },
  {
    id: 'gion',
    latitude: 35.0037,
    longitude: 135.7788,
    radius: 150,
    messages: {
      en: {
        title: '👘 Gion Private Alley Notice',
        body: 'Photography is prohibited in private alleys. Please do not touch or block Maiko/Geiko.',
      },
      zh: {
        title: '👘 祇园私人小巷提示',
        body: '私人小巷内禁止拍照。请勿触碰或拦住舞伎与艺伎。',
      },
      ko: {
        title: '👘 기온 사유지 골목 안내',
        body: '사유지 골목 내에서는 사진 촬영이 금지되어 있습니다. 마이코를 만지거나 길을 막지 마세요.',
      },
      ja: {
        title: '👘 祇園エリア案内（テスト）',
        body: '私道での撮影は禁止されています。舞妓さんへの接触はお控えください。',
      },
    },
  },
];

function getDeviceLanguage(): 'en' | 'zh' | 'ko' | 'ja' {
  const locale = Localization.getLocales()[0]?.languageCode ?? 'en';
  if (locale === 'zh' || locale === 'ko' || locale === 'ja') return locale;
  return 'en';
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

TaskManager.defineTask(GEOFENCING_TASK_NAME, async ({ data, error }: any) => {
  if (error) {
    console.error('Geofencing error:', error);
    return;
  }
  if (data.eventType === Location.GeofencingEventType.Enter) {
    const spotId = data.region.identifier;
    const spot = MANNER_SPOTS.find((s) => s.id === spotId);

    if (spot) {
      const lang = getDeviceLanguage();
      const content = spot.messages[lang];

      await Notifications.scheduleNotificationAsync({
        content: {
          title: content.title,
          body: content.body,
          sound: true,
        },
        trigger: null,
      });
    }
  }
});

export default function App() {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);

  useEffect(() => {
    setupPermissionsAndLocation();
  }, []);

  const setupPermissionsAndLocation = async () => {
    const { status: notifStatus } = await Notifications.requestPermissionsAsync();
    if (notifStatus !== 'granted') {
      Alert.alert('通知エラー', 'マナー通知を受け取るには通知の許可が必要です。');
    }

    const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
    if (fgStatus !== 'granted') {
      Alert.alert('位置情報エラー', '地図表示のために位置情報の許可が必要です。');
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});
    setCurrentLocation(loc);

    const started = await Location.hasStartedGeofencingAsync(GEOFENCING_TASK_NAME);
    setIsMonitoring(started);
  };

  const toggleGeofencing = async () => {
    if (isMonitoring) {
      await Location.stopGeofencingAsync(GEOFENCING_TASK_NAME);
      setIsMonitoring(false);
      Alert.alert('停止', 'マナー通知のバックグラウンド監視を停止しました。');
      return;
    }

    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    if (bgStatus !== 'granted') {
      Alert.alert(
        'バックグラウンド許可が必要です',
        '設定画面から位置情報の許可を「常に許可」に変更してください。'
      );
      return;
    }

    const regions: Location.LocationRegion[] = MANNER_SPOTS.map((spot) => ({
      identifier: spot.id,
      latitude: spot.latitude,
      longitude: spot.longitude,
      radius: spot.radius,
      notifyOnEnter: true,
      notifyOnExit: false,
    }));

    await Location.startGeofencingAsync(GEOFENCING_TASK_NAME, regions);
    setIsMonitoring(true);
    Alert.alert('監視開始', '対象エリアに入ると自動で多言語マナー通知が届きます。');
  };

  const sendTestNotification = async () => {
    const lang = getDeviceLanguage();
    const sample = MANNER_SPOTS[0].messages[lang];
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `[TEST] ${sample.title}`,
        body: sample.body,
      },
      trigger: null,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <MapView
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        showsUserLocation={true}
        initialRegion={{
          latitude: currentLocation?.coords.latitude ?? 34.6687,
          longitude: currentLocation?.coords.longitude ?? 135.5013,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
      >
        {MANNER_SPOTS.map((spot) => (
          <React.Fragment key={spot.id}>
            <Marker
              coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
              title={spot.messages[getDeviceLanguage()].title}
              description={spot.messages[getDeviceLanguage()].body}
            />
            <Circle
              center={{ latitude: spot.latitude, longitude: spot.longitude }}
              radius={spot.radius}
              fillColor="rgba(255, 87, 34, 0.25)"
              strokeColor="rgba(255, 87, 34, 0.8)"
            />
          </React.Fragment>
        ))}
      </MapView>

      <View style={styles.panel}>
        <Text style={styles.statusText}>
          ステータス: {isMonitoring ? '🟢 バックグラウンド監視中' : '⚪ 停止中'}
        </Text>
        <Text style={styles.langText}>検出言語: {getDeviceLanguage().toUpperCase()}</Text>

        <TouchableOpacity
          style={[styles.button, isMonitoring ? styles.stopBtn : styles.startBtn]}
          onPress={toggleGeofencing}
        >
          <Text style={styles.buttonText}>
            {isMonitoring ? 'マナー通知を停止する' : 'マナー通知を開始する'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.testBtn} onPress={sendTestNotification}>
          <Text style={styles.testBtnText}>通知テスト（現地に行かず動作確認）</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  map: { flex: 1 },
  panel: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  statusText: { fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  langText: { fontSize: 12, color: '#666', marginBottom: 12 },
  button: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  startBtn: { backgroundColor: '#007AFF' },
  stopBtn: { backgroundColor: '#FF3B30' },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  testBtn: {
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
  },
  testBtnText: { color: '#333', fontSize: 13 },
});
