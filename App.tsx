import React, { useState, useEffect } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, View, Alert, DeviceEventEmitter } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StackRegistry } from './src/navigation/StackRegistry';
import { NATIVE_HEADER_TITLES, StackRouteName, TABS_ROUTE } from './src/navigation/stack-routes';
import { API_BASE_URL } from './src/config';
import messaging from '@react-native-firebase/messaging';
import { LoginScreen } from './src/features/auth/LoginScreen';
import { getAuthContext, AuthContext, setAuthContext } from './src/api/auth-context';
import { ScreenRegistry } from './src/navigation/ScreenRegistry';
import { ROUTES } from './src/constants/routes';
import { AuthenticationsClient } from './src/api/iam-client';
import { Bell, LayoutDashboard, ClipboardList, BookOpen, FileText, CheckSquare, BarChart2, User, PlusCircle, AlertTriangle, Tag, RefreshCw, Activity, Settings, Calendar, File, Users } from 'lucide-react-native';
import { WorkOrderListScreen } from './src/features/work-order/WorkOrderListScreen';
import { ProfileScreen } from './src/features/profile/ProfileScreen';

const Tab = createBottomTabNavigator();
// Root stack: the bottom tabs, plus detail screens pushed above them.
const Stack = createNativeStackNavigator();

// Map common menu paths to Lucide icons
const iconMap: Record<string, any> = {
  [ROUTES.WORK_ORDERS]: ClipboardList,
  [ROUTES.WORK_ORDERS_NEW]: PlusCircle,
  [ROUTES.REPORT_BREAKDOWN]: AlertTriangle,
  [ROUTES.MY_TICKETS]: Tag,
  [ROUTES.REASSIGN]: RefreshCw,
  [ROUTES.CALIBRATION]: CheckSquare,
  [ROUTES.APPROVALS]: FileText,
  [ROUTES.REPORTS]: BarChart2,
  [ROUTES.NOTIFICATIONS]: Bell,
  [ROUTES.OEE]: Activity,
  [ROUTES.TEMPLATES]: FileText,
  [ROUTES.SETTINGS]: Settings,
  [ROUTES.PROCEDURES]: BookOpen,
  [ROUTES.PREVENTIVE_MAINTENANCE]: Calendar,
  [ROUTES.INVOICES]: File,
  [ROUTES.VENDORS]: Users,
};

function getIconForPath(path: string) {
  return iconMap[path] || LayoutDashboard;
}

// Helper to recursively check menu permissions and build permitted screens
function buildPermittedScreens(menus: any[] = []): Array<{ name: string; component: any; path: string }> {
  const screens: Array<{ name: string; component: any; path: string }> = [];

  // We'll always ensure Tasks is available as a fallback dashboard if they have work orders
  // But let's build the array based on what's in the registry

  const processMenu = (menu: any) => {
    if (typeof menu === 'string') {
      if (ScreenRegistry[menu]) {
        screens.push({
          name: menu.replace('/', ''),
          component: ScreenRegistry[menu],
          path: menu,
        });
      }
      return;
    }

    if (menu.path && ScreenRegistry[menu.path]) {
      screens.push({
        name: menu.name || menu.path.replace('/', ''),
        component: ScreenRegistry[menu.path],
        path: menu.path,
      });
    }
    if (menu.subMenuData) {menu.subMenuData.forEach(processMenu);}
    if (menu.subMenuChildren) {menu.subMenuChildren.forEach(processMenu);}
  };

  menus.forEach(processMenu);

  // Deduplicate by path
  const unique = screens.filter((s, idx, arr) => arr.findIndex(item => item.path === s.path) === idx);
  return unique;
}

type PermittedScreen = { name: string; component: any; path: string };

// The tabs live inside the root stack. They are a stable component that reads
// the user's permitted screens from context, so App re-renders never remount
// the tab bar (and reset the open tab).
const PermittedScreensContext = React.createContext<PermittedScreen[]>([]);

function MainTabs() {
  const permittedScreens = React.useContext(PermittedScreensContext);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          if (route.name === 'Profile') {return <User color={color} size={size} />;}
          const screenMeta = permittedScreens.find(s => s.name === route.name);
          const IconComponent = screenMeta ? getIconForPath(screenMeta.path) : LayoutDashboard;
          return <IconComponent color={color} size={size} />;
        },
        tabBarActiveTintColor: '#6366f1',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: styles.tabBar,
        headerShown: false,
      })}
    >
      {permittedScreens.length > 0 ? (
        permittedScreens.map(screen => (
          <Tab.Screen
            key={screen.path}
            name={screen.name}
            component={screen.component}
          />
        ))
      ) : (
        // Fallback if no permissions are configured yet or parsing failed
        <Tab.Screen name="Dashboard" component={WorkOrderListScreen} />
      )}
      {/* Always show Profile Tab */}
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [auth, setAuth] = useState<AuthContext | null>(null);
  const [loading, setLoading] = useState(true);

  // Check stored auth context on startup
  useEffect(() => {
    getAuthContext()
      .then(async context => {
        // Fetch fresh menus on startup for FAANG-level security/freshness
        try {
          const data = await AuthenticationsClient.getMyMenus(context.token);
          if (data.status && data.data?.menuPermissions) {
            context.menuPermissions = data.data.menuPermissions;
            // Persist the fresh menus immediately so offline mode next time works
            await setAuthContext(context);
          }
        } catch (e) {
          console.log('Failed to fetch fresh menus, falling back to cached context', e);
        }

        setAuth(context);
        setLoading(false);
      })
      .catch(() => {
        setAuth(null);
        setLoading(false);
      });

    const logoutListener = DeviceEventEmitter.addListener('app_logout', () => {
      setAuth(null);
    });

    return () => {
      logoutListener.remove();
    };
  }, []);

  useEffect(() => {
    if (!auth) {return;}

    const registerDeviceToken = async () => {
      try {
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (enabled) {
          const token = await messaging().getToken();

          await fetch(`${API_BASE_URL}/workforce/users/${auth.userId}/device-token`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-tenant-id': auth.tenantId,
              'Authorization': `Bearer ${auth.token}`,
            },
            body: JSON.stringify({ token }),
          }).catch(err => console.log('Silently failing to register token locally', err));
        }
      } catch (e) {
        console.warn('Firebase Messaging not supported in this environment yet.', e);
      }
    };

    registerDeviceToken();

    // Foreground message handler
    const unsubscribe = messaging().onMessage(async (remoteMessage: any) => {
      Alert.alert(
        remoteMessage.notification?.title || 'New Notification',
        remoteMessage.notification?.body
      );
    });

    return unsubscribe;
  }, [auth]);

  // Splash — waiting for auth check
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
      </SafeAreaView>
    );
  }

  // Not authenticated — show login
  if (!auth) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <LoginScreen onAuthenticated={() => {
           getAuthContext().then(setAuth);
        }} />
      </SafeAreaView>
    );
  }

  const permittedScreens = buildPermittedScreens(auth.menuPermissions || []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.content}>
        <PermittedScreensContext.Provider value={permittedScreens}>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name={TABS_ROUTE} component={MainTabs} />
            {(Object.keys(StackRegistry) as StackRouteName[]).map(name => (
              <Stack.Screen
                key={name}
                name={name}
                component={StackRegistry[name]}
                options={
                  NATIVE_HEADER_TITLES[name]
                    ? {
                        headerShown: true,
                        title: NATIVE_HEADER_TITLES[name],
                        headerStyle: styles.stackHeader,
                        headerTintColor: '#fff',
                      }
                    : undefined
                }
              />
            ))}
          </Stack.Navigator>
        </NavigationContainer>
        </PermittedScreensContext.Provider>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingBottom: 5,
    height: 60,
  },
  stackHeader: {
    backgroundColor: '#1e293b',
  },
});
