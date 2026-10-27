import { useState } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Alert, Text, TextInput, View } from 'react-native';
import { BrandMark, Card, PrimaryButton, Screen, useUI } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useAppTheme } from '@/theme-provider';

export default function SignInScreen() {
  const ui = useUI();
  const { colors } = useAppTheme();
  const { configured, session, ready, signIn, signUp } = useAuth();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);

  if (!configured || (ready && session)) return <Redirect href="/(tabs)" />;
  if (!ready) return <Screen><ActivityIndicator color={colors.primary} /></Screen>;

  async function submit() {
    if (pending) return;
    if (!email.includes('@') || password.length < 6) {
      Alert.alert('Check your details', 'Enter a valid email and password of at least six characters.');
      return;
    }
    setPending(true);
    try {
      if (register) {
        const requiresEmail = await signUp(email.trim(), password);
        if (requiresEmail) Alert.alert('Check your email', 'Follow the email confirmation link, then sign in.');
      } else {
        await signIn(email.trim(), password);
      }
    } catch (error) {
      Alert.alert(register ? 'Sign-up failed' : 'Sign-in failed',
        error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <View style={{ alignItems: 'center', paddingTop: 35, gap: 13 }}>
        <BrandMark />
        <Text style={ui.kicker}>SMART SHOP</Text>
        <Text style={[ui.title, { textAlign: 'center' }]}>
          {register ? 'Create your account.' : 'Welcome back.'}
        </Text>
        <Text style={[ui.subtitle, { textAlign: 'center' }]}>
          Your shopping budget, saved securely and ready when you are.
        </Text>
      </View>
      <Card>
        <Text style={ui.label}>Email</Text>
        <TextInput autoCapitalize="none" keyboardType="email-address" autoComplete="email"
          accessibilityLabel="Email" value={email} onChangeText={setEmail}
          placeholder="you@example.com" placeholderTextColor={colors.placeholder} style={ui.input} />
        <Text style={ui.label}>Password</Text>
        <TextInput accessibilityLabel="Password" secureTextEntry value={password}
          onChangeText={setPassword} autoComplete={register ? 'new-password' : 'current-password'}
          placeholder="At least 6 characters" placeholderTextColor={colors.placeholder} style={ui.input} />
        {pending && <ActivityIndicator color={colors.primary} />}
        <PrimaryButton label={register ? 'Create account' : 'Sign in'}
          disabled={pending} onPress={() => { void submit(); }} />
        <PrimaryButton label={register ? 'Already have an account? Sign in' : 'New here? Create account'}
          secondary disabled={pending} onPress={() => setRegister((prev) => !prev)} />
      </Card>
      <Text style={[ui.subtitle, { textAlign: 'center', fontSize: 12 }]}>
        This project uses Supabase Email authentication. Your shopping data is private to your account.
      </Text>
    </Screen>
  );
}
