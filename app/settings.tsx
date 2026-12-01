import { Screen } from "@/components/shared/Screen";
import { ProfileAvatar, useProfile } from "@/features/profile";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import {
	ArrowDownLeft,
	Bell,
	ArrowLeft,
	ChevronRight,
	CloudOff,
	Database,
	Info,
	Palette,
	ShieldCheck,
	Tags,
	WalletCards,
	type LucideIcon,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useTransactionFilterStore } from "@/stores/transaction-filter.store";
import { colors } from "@/theme/colors";
import { radii, shadows, spacing } from "@/theme/spacing";
import { fontFamily } from "@/theme/typography";
import { createThemedStyles, useThemeName } from "@/theme/styles";

const appVersion = Constants.expoConfig?.version ?? "1.0.0";

export default function SettingsScreen(): React.JSX.Element {
  const theme = useThemeName();
	const router = useRouter();
	const setTransactionType = useTransactionFilterStore(
		(state) => state.setType,
	);
	const setTransactionCategory = useTransactionFilterStore(
		(state) => state.setCategoryId,
	);
	const { profile } = useProfile();
	const profileDetail = [profile.role, profile.organization]
		.filter(Boolean)
		.join(" · ");
	return (
		<Screen>
			<ScrollView
				contentContainerStyle={styles.content}
				showsVerticalScrollIndicator={false}>
				<View style={styles.header}>
					<Pressable
						accessibilityLabel="Go back"
						accessibilityRole="button"
						onPress={() => router.back()}
						style={styles.back}>
						<ArrowLeft
							color={colors.text}
							size={22}
						/>
					</Pressable>
					<View>
						<Text style={styles.title}>Settings</Text>
					</View>
				</View>

				<Pressable
					accessibilityLabel="Edit profile"
					accessibilityRole="button"
					onPress={() => router.push("/profile")}
					style={({ pressed }) => [
						styles.identityCard,
						pressed && styles.pressed,
					]}>
					<ProfileAvatar
						avatarUri={profile.avatarUri}
						displayName={profile.displayName}
						size={58}
					/>
					<View style={styles.identityCopy}>
						<Text style={styles.identityTitle}>
							{profile.displayName || "Set up your profile"}
						</Text>
						<Text
							numberOfLines={2}
							style={styles.identityText}>
							{profileDetail || "Add your name, photo, and internship details"}
						</Text>
					</View>
					<ChevronRight
						color={colors.forest}
						size={19}
					/>
				</Pressable>

				<SettingsSection title="Manage your money">
					<SettingsLink icon={Bell} label="Budget alerts" value="Choose daily and monthly notifications" onPress={() => router.push('/alerts')} />
					<SettingsLink
						icon={ArrowDownLeft}
						label="Income history"
						value="View transactions filtered to income"
						onPress={() => {
							setTransactionType("income");
							setTransactionCategory(null);
							router.push("/transactions");
						}}
					/>
					<SettingsLink
						icon={Tags}
						label="Categories"
						value="Manage income and expense categories"
						onPress={() => router.push("/categories")}
					/>
				</SettingsSection>

				<SettingsSection title="Security">
					<SettingsLink
						icon={ShieldCheck}
						label="App lock"
						value="PIN, fingerprint, and auto lock"
						onPress={() => router.push('/security')}
					/>
					<SettingsLink
						icon={ShieldCheck}
						label="PIN screen preview"
						value="Try the six-digit wallet lock layout"
						onPress={() => router.push('/pin-preview')}
					/>
				</SettingsSection>

				<SettingsSection title="Data & storage">
					<SettingsLink
						icon={Database}
						label="Data management"
						value="Export CSV, back up, or restore your wallet"
						onPress={() => router.push("/data-management")}
					/>
					<SettingsRow
						icon={CloudOff}
						label="Offline mode"
						value="No account or cloud sync"
					/>
				</SettingsSection>

				<SettingsSection title="Current defaults">
					<SettingsRow
						icon={WalletCards}
						label="Currency"
						value="Myanmar Kyat (MMK)"
					/>
					<SettingsRow
						icon={Info}
						label="Date format"
						value="Long date format"
					/>
					<SettingsLink
						icon={Palette}
						label="Appearance"
						value={`${theme.charAt(0).toUpperCase()}${theme.slice(1)} theme`}
						onPress={() => router.push('/appearance')}
					/>
				</SettingsSection>

				<SettingsSection title="About">
					<SettingsRow
						icon={ShieldCheck}
						label="Privacy"
						value="Financial records stay on this device"
					/>
					<SettingsRow
						icon={Info}
						label="About Intern Wallet"
						value={`Version ${appVersion}`}
					/>
				</SettingsSection>
			</ScrollView>
		</Screen>
	);
}

type SettingsRowProps = { icon: LucideIcon; label: string; value: string };

function SettingsSection({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}): React.JSX.Element {
	return (
		<View style={styles.section}>
			<Text style={styles.sectionTitle}>{title}</Text>
			<View style={styles.card}>{children}</View>
		</View>
	);
}

function SettingsRow({
	icon: Icon,
	label,
	value,
}: SettingsRowProps): React.JSX.Element {
	return (
		<View style={styles.row}>
			<View style={styles.rowIcon}>
				<Icon
					color={colors.forest}
					size={19}
					strokeWidth={2.1}
				/>
			</View>
			<View style={styles.rowCopy}>
				<Text style={styles.rowLabel}>{label}</Text>
				<Text style={styles.rowValue}>{value}</Text>
			</View>
		</View>
	);
}

function SettingsLink({
	icon: Icon,
	label,
	value,
	onPress,
}: SettingsRowProps & { onPress: () => void }): React.JSX.Element {
	return (
		<Pressable
			accessibilityRole="button"
			onPress={onPress}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
			<View style={styles.rowIcon}>
				<Icon
					color={colors.forest}
					size={19}
					strokeWidth={2.1}
				/>
			</View>
			<View style={styles.rowCopy}>
				<Text style={styles.rowLabel}>{label}</Text>
				<Text style={styles.rowValue}>{value}</Text>
			</View>
			<ChevronRight
				color={colors.textMuted}
				size={18}
			/>
		</Pressable>
	);
}

const styles = createThemedStyles(() => ({
	content: {
		paddingHorizontal: spacing.screenHorizontal,
		paddingTop: spacing.screenTop,
		paddingBottom: spacing.xxl,
	},
	header: {
		alignItems: "center",
		flexDirection: "row",
		gap: spacing.sm,
		marginTop: spacing.sm,
	},
	back: {
		alignItems: "center",
		backgroundColor: colors.surface,
		borderRadius: 99,
		height: 44,
		justifyContent: "center",
		width: 44,
	},
	eyebrow: {
		color: colors.income,
		fontFamily: fontFamily.semiBold,
		fontSize: 10,
		letterSpacing: 1.2,
	},
	title: {
		color: colors.text,
		fontFamily: fontFamily.bold,
		fontSize: 28,
		marginTop: 2,
	},
	identityCard: {
		alignItems: "center",
		backgroundColor: colors.forestSoft,
		borderRadius: radii.lg,
		flexDirection: "row",
		marginTop: spacing.xl,
		padding: spacing.md,
	},
	identityCopy: { flex: 1, marginLeft: spacing.md },
	identityTitle: {
		color: colors.forest,
		fontFamily: fontFamily.bold,
		fontSize: 17,
	},
	identityText: {
		color: colors.forestDark,
		fontFamily: fontFamily.regular,
		fontSize: 12,
		lineHeight: 18,
		marginTop: spacing.xs,
	},
	section: { marginTop: spacing.xl },
	sectionTitle: {
		color: colors.textMuted,
		fontFamily: fontFamily.medium,
		fontSize: 12,
		letterSpacing: 0.4,
		marginBottom: spacing.sm,
		textTransform: "uppercase",
	},
	card: {
		backgroundColor: colors.surface,
		borderRadius: radii.md,
		paddingHorizontal: spacing.md,
		...shadows.soft,
	},
	row: {
		alignItems: "center",
		borderBottomColor: colors.border,
		borderBottomWidth: StyleSheet.hairlineWidth,
		flexDirection: "row",
		minHeight: 72,
		paddingVertical: spacing.sm,
	},
	pressed: { opacity: 0.72 },
	rowIcon: {
		alignItems: "center",
		backgroundColor: colors.forestSoft,
		borderRadius: radii.sm,
		height: 38,
		justifyContent: "center",
		marginRight: spacing.sm,
		width: 38,
	},
	rowCopy: { flex: 1, minWidth: 0 },
	rowLabel: {
		color: colors.text,
		fontFamily: fontFamily.semiBold,
		fontSize: 14,
	},
	rowValue: {
		color: colors.textMuted,
		fontFamily: fontFamily.regular,
		fontSize: 12,
		lineHeight: 18,
		marginTop: 3,
	},
}));
