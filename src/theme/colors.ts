import { useColorScheme } from 'react-native';

const light = {
  background: '#F2F2F7',
  card: '#FFFFFF',
  text: '#111114',
  subtext: '#6B6B73',
  border: '#E3E3E8',
  input: '#F2F2F7',
  accent: '#16A34A',
  accentText: '#FFFFFF',
  danger: '#DC2626',
  calories: '#16A34A',
  protein: '#E11D48',
  carbs: '#D97706',
  fat: '#2563EB',
  track: '#E5E7EB',
};

const dark: typeof light = {
  background: '#000000',
  card: '#1C1C1E',
  text: '#F5F5F7',
  subtext: '#9A9AA2',
  border: '#2C2C2E',
  input: '#2C2C2E',
  accent: '#22C55E',
  accentText: '#04140A',
  danger: '#F87171',
  calories: '#22C55E',
  protein: '#FB7185',
  carbs: '#FBBF24',
  fat: '#60A5FA',
  track: '#2C2C2E',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useIsDark() {
  return useColorScheme() === 'dark';
}
