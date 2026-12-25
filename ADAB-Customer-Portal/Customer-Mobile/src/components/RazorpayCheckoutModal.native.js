import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { ShieldCheck, X } from 'lucide-react-native';
import { buildRazorpayOptions } from '../utils/razorpayConfig';
import { COLORS, FONTS } from '../theme/tokens';

/**
 * Native Android/iOS Razorpay Standard Checkout WebView Modal
 * Loads official checkout.razorpay.com/v1/checkout.js inside Expo Go / RN without ejecting.
 */
export default function RazorpayCheckoutModal({
  visible,
  session,
  onSuccess,
  onDismiss,
  onError,
}) {
  const [loadingPage, setLoadingPage] = useState(true);

  const checkoutHtml = useMemo(() => {
    if (!session?.key || !session?.orderId) return '';
    const opts = buildRazorpayOptions({
      key: session.key,
      amountPaise: session.amountPaise,
      currency: session.currency || 'INR',
      orderId: session.orderId,
      orderNumber: session.orderNumber,
      customerId: session.customerId,
      method: session.method,
      prefill: session.prefill || {},
    });

    const serialized = JSON.stringify(opts).replace(/</g, '\\u003c');

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #F6F9F6; display: flex; align-items: center; justify-content: center; height: 100vh; color: #0F172A; }
    .box { text-align: center; padding: 24px; }
    .spinner { width: 32px; height: 32px; border: 3px solid #DCFCE7; border-top-color: #15803D; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 12px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="box">
    <div class="spinner"></div>
    <p style="font-weight:700;margin:0 0 4px;">Opening Razorpay Checkout...</p>
    <p style="font-size:13px;color:#64748B;margin:0;">Secured by 256-bit encryption</p>
  </div>
  <script>
    (function () {
      function send(type, payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload || {} }));
        }
      }
      function startCheckout() {
        if (typeof window.Razorpay !== 'function') {
          send('ERROR', { description: 'Razorpay SDK failed to initialize.' });
          return;
        }
        var options = ${serialized};
        options.modal = {
          ondismiss: function () { send('DISMISS', {}); }
        };
        options.handler = function (res) {
          send('SUCCESS', res);
        };
        var rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (res) {
          send('ERROR', (res && res.error) ? res.error : { description: 'Payment failed' });
        });
        rzp.open();
      }
      if (document.readyState === 'complete') {
        startCheckout();
      } else {
        window.addEventListener('load', startCheckout);
      }
    })();
  </script>
</body>
</html>`;
  }, [session]);

  if (!visible || !session) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onDismiss}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <ShieldCheck size={18} color={COLORS.brand[700]} />
            <Text style={styles.headerTitle}>Razorpay Secure Checkout</Text>
          </View>
          <Pressable onPress={onDismiss} style={styles.closeBtn}>
            <X size={20} color={COLORS.text.main} />
          </Pressable>
        </View>

        <View style={styles.webWrap}>
          {loadingPage ? (
            <View style={styles.loaderOverlay}>
              <ActivityIndicator size="large" color={COLORS.brand[700]} />
            </View>
          ) : null}
          <WebView
            originWhitelist={['*']}
            javaScriptEnabled
            domStorageEnabled
            mixedContentMode="compatibility"
            source={{ html: checkoutHtml, baseUrl: 'https://checkout.razorpay.com' }}
            onLoadEnd={() => setLoadingPage(false)}
            onMessage={(event) => {
              try {
                const msg = JSON.parse(event.nativeEvent.data);
                if (msg.type === 'SUCCESS' && onSuccess) {
                  onSuccess(msg.payload);
                } else if (msg.type === 'DISMISS' && onDismiss) {
                  onDismiss();
                } else if (msg.type === 'ERROR' && onError) {
                  onError(msg.payload);
                }
              } catch {
                if (onError) onError({ description: 'Invalid gateway response' });
              }
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.surface.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text.main },
  closeBtn: { padding: 4 },
  webWrap: { flex: 1, position: 'relative' },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    backgroundColor: COLORS.surface.bg,
  },
});
