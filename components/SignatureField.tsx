import { useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import SignatureScreen from 'react-native-signature-canvas';
import AppText from './AppText';
import Card from './Card';
import { ModalHeader } from './Layout';
import { colors, radius, space } from '../theme';

type Props = {
  /** Whose signature this is, e.g. "Client signature". */
  label: string;
  /** The saved signature as a data URI, or null when not signed yet. */
  value: string | null;
  onChange: (signature: string) => void;
};

// The drawing pad is a web page inside the app, so its buttons are styled with CSS.
const PAD_STYLE = `
  body { display: flex; flex-direction: column; height: 100vh; margin: 0; padding: 0; background: ${colors.surface}; }
  .m-signature-pad { flex: 1; display: flex; flex-direction: column; box-shadow: none; border: none; margin: 0; }
  .m-signature-pad--body { flex: 1; position: relative; }
  .m-signature-pad--body canvas { touch-action: none; position: absolute; left: 0; top: 0; width: 100%; height: 100%; border-radius: 0; box-shadow: none; }
  .m-signature-pad--footer { display: flex !important; justify-content: space-between; gap: 12px; padding: 16px 20px; align-items: center; background: ${colors.surface}; border-top: 1px solid ${colors.border}; }
  .m-signature-pad--footer .description { display: none; }
  .button { flex: 1; height: 52px; font-size: 16px; font-weight: 600; border-radius: ${radius.md}px; border: none; font-family: -apple-system, system-ui, sans-serif; }
  .button.clear { background-color: ${colors.surfaceMuted}; color: ${colors.textSecondary}; }
  .button.save { background-color: ${colors.brand}; color: ${colors.onDark}; }
`;

/** A row that shows whether a signature has been collected and opens the drawing pad to collect it. */
export default function SignatureField({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card
        onPress={() => setOpen(true)}
        style={[styles.row, value ? styles.rowSigned : null]}
        accessibilityLabel={`${label}. ${value ? 'Signed. Opens the drawing pad to redo.' : 'Required. Opens the drawing pad.'}`}
      >
        {value ? (
          <View style={styles.preview}>
            <Image source={{ uri: value }} style={styles.previewImage} />
          </View>
        ) : (
          <View style={styles.previewEmpty}>
            <MaterialCommunityIcons name="draw-pen" size={24} color={colors.brand} />
          </View>
        )}
        <View style={styles.text}>
          <AppText variant="subheading">{label}</AppText>
          <AppText variant="caption" color={value ? 'success' : 'textMuted'}>
            {value ? 'Signed · tap to redo' : 'Required · tap to sign'}
          </AppText>
        </View>
        <MaterialCommunityIcons
          name={value ? 'check-circle' : 'chevron-right'}
          size={24}
          color={value ? colors.success : colors.textDisabled}
        />
      </Card>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal} edges={['bottom']}>
          <ModalHeader title={label} subtitle="Sign in the space below" onClose={() => setOpen(false)} />
          <View style={styles.pad}>
            <SignatureScreen
              onOK={(signature) => {
                onChange(signature);
                setOpen(false);
              }}
              onEmpty={() => console.log("Empty")}
              descriptionText={label}
              clearText="Clear"
              confirmText="Save signature"
              autoClear={false}
              minWidth={1}
              maxWidth={4}
              dotSize={2}
              penColor={colors.text}
              webStyle={PAD_STYLE}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  rowSigned: { borderColor: colors.successBorder, borderWidth: 1 },
  preview: {
    width: 64,
    height: 44,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  previewImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  previewEmpty: {
    width: 64,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSoft,
  },
  text: { flex: 1, gap: 1 },
  modal: { flex: 1, backgroundColor: colors.surface },
  pad: { flex: 1 },
});
