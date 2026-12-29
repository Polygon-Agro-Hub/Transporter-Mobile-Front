import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Linking, Alert } from "react-native";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, FontAwesome6 } from "@expo/vector-icons";
import CustomHeader from "@/component/common/CustomHeader";
import { RootStackParamList } from "@/types/types";
import { formatNumberWithCommas } from "@/utils/formatNumberWithCommas";

// TODO: replace with your real support number
const SUPPORT_PHONE = "0712795795";

type Lang = "en" | "si" | "ta";

const LANGUAGES: { key: Lang; label: string }[] = [
  { key: "en", label: "English" },
  { key: "si", label: "සිංහල" },
  { key: "ta", label: "தமிழ்" },
];

const CONTENT = {
  en: {
    title: "Guidelines",
    language: "Language",
    call: "Make a Call",
    ok: "Ok, Got it!",
    q1: "What is the total amount I should transfer today?",
    cod: "Total Cash on Delivery (COD) received",
    due: "Total outstanding due",
    extra: "Previous Extra Payment",
    transfer: "Transfer amount",
    q2: "What if I use a CDM instead of online banking and transfer less than I received because the machine doesn't accept notes under 100 rupees?",
    a2: "The remaining balance will be added to your outstanding due. You can settle it the next day along with your next day's COD collection; otherwise, it will be deducted on payday.",
    q3: "What if I transfer more than I received through the CDM?",
    a3: "Any additional amount you transfer will be refunded to you on payday.",
  },
  si: {
    title: "මාර්ගෝපදේශ",
    language: "භාෂාව",
    call: "අමතන්න",
    ok: "හරි, තේරුණා!",
    q1: "අද තැන්පත් කල යුතු මුළු මුදල කොපමණද?",
    cod: "COD (අයිතම භාරදීමේදී මුදල් ලබාගැනීම) මඟින් ලැබුණු මුළු මුදල",
    due: "මුළු හිඟ මුදල",
    extra: "පෙර අතිරේක ගෙවීම",
    transfer: "මාරු කළ යුතු මුළු මුදල",
    q2: "CDM යන්ත්‍රයක් භාවිත කර, රු. 100ට අඩු නෝට්ටු භාර නොගන්නා නිසා මට ලැබුණු මුදලට වඩා අඩු මුදලක් තැන්පත් කළහොත් ඉදිරි ක්‍රියාපටිපාටිය කෙසේද?",
    a2: "ඉතිරි මුදල ඔබගේ හිඟ මුදලට එකතු වේ. ඊළඟ දිනයේදී ඔබට එම මුදල පියවිය හැකිය. එසේ නොමැති නම්, එය වැටුප් ගෙවන දිනයේදී ඔබගේ වැටුපෙන් අඩු කරනු ලැබේ.",
    q3: "CDM යන්ත්‍රය හරහා මා ලැබුණු මුදලට වඩා වැඩි මුදලක් තැන්පත් කළහොත් කුමක් සිදුවේද?",
    a3: "ඔබ අමතරව තැන්පත් කරන ඕනෑම මුදලක් වැටුප් ගෙවන දිනයේදී ඔබට නැවත ලබා දෙනු ඇත.",
  },
  ta: {
    title: "வழிகாட்டுதல்கள்",
    language: "மொழி",
    call: "அழைக்கவும்",
    ok: "சரி, புரிந்தது!",
    q1: "இன்று டெபாசிட் செய்ய வேண்டிய மொத்தத் தொகை எவ்வளவு?",
    cod: "COD (பணம் செலுத்திப் பெறுதல்) மூலம் பெறப்பட்ட மொத்தத் தொகை",
    due: "செலுத்த வேண்டிய மொத்தத் தொகை",
    extra: "முந்தைய கூடுதல் கட்டணம்",
    transfer: "மாற்றப்பட வேண்டிய மொத்தத் தொகை",
    q2: "CDM இயந்திரம் ரூ. 100-க்குக் குறைவான நோட்டுகளை ஏற்காது என்பதால், அதைப் பயன்படுத்திப் பெற்ற தொகையை விடக் குறைவாக டெபாசிட் செய்தால் என்ன செய்வது?",
    a2: "மீதமுள்ள தொகை உங்கள் நிலுவைத் தொகையுடன் சேர்க்கப்படும். நீங்கள் அந்தத் தொகையை அடுத்த நாள் செலுத்தலாம். இல்லையெனில், அது சம்பள நாளில் உங்கள் சம்பளத்திலிருந்து கழிக்கப்படும்.",
    q3: "CDM இயந்திரம் மூலம் பெற்ற தொகையை விட அதிகமாக டெபாசிட் செய்தால் என்ன நடக்கும்?",
    a3: "நீங்கள் கூடுதலாக டெபாசிட் செய்யும் தொகை, சம்பள நாளில் உங்களுக்குத் திருப்பித் தரப்படும்.",
  },
};

const CashHandOverGuidelines: React.FC = () => {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "CashHandOverGuidelines">>();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>("en");
  const [open, setOpen] = useState<number[]>([]);
  const t = CONTENT[lang];
  const cod = params?.amount ?? 0;
  // Positive = previous due (add), negative = previous extra (reduce)
  const due = params?.outstandingDue ?? 0;
  const total = Math.max(0, Math.round((cod + due) * 100) / 100);
  const money = (value: number) => `Rs. ${formatNumberWithCommas(value)}`;

  const toggle = (i: number) =>
    setOpen((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const makeCall = () =>
    Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() =>
      Alert.alert("Error", "Unable to open the dialer"),
    );

  const answerText = (text: string) => (
    <Text className="text-xs leading-5 text-[#6B7280]">{text}</Text>
  );

  const amountRow = (label: string, value: string) => (
    <View className="flex-row justify-between">
      <Text className="flex-1 mr-2 text-xs text-[#6B7280]">{label}</Text>
      <Text className="text-xs font-semibold text-gray-900">{value}</Text>
    </View>
  );

  const faqs = [
    {
      question: t.q1,
      answer: (
        <>
          <View className="pb-2 border-b border-[#D5D9E4]" style={{ gap: 4 }}>
            {amountRow(t.cod, money(cod))}
            {due > 0 && amountRow(t.due, money(due))}
            {due < 0 && amountRow(t.extra, `- ${money(Math.abs(due))}`)}
          </View>
          <View className="flex-row justify-between pt-2">
            <Text className="flex-1 mr-2 text-sm font-semibold text-gray-900">{t.transfer}</Text>
            <Text className="text-sm font-bold text-gray-900">{money(total)}</Text>
          </View>
        </>
      ),
    },
    { question: t.q2, answer: answerText(t.a2) },
    { question: t.q3, answer: answerText(t.a3) },
  ];

  return (
    <View className="flex-1 bg-white">
      <CustomHeader
        title={t.title}
        titleStyle={{ fontSize: 16, fontWeight: "700" }}
        showBackButton={false}
        rightComponent={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityLabel="Close"
            className="w-8 h-8 rounded-full bg-[#4B5563] items-center justify-center"
          >
            <Ionicons name="close" size={20} color="white" />
          </TouchableOpacity>
        }
      />

      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
        {/* Language selector */}
        <View className="flex-row items-center rounded-2xl border border-[#D5D9E4] px-3 py-2">
          <Ionicons name="language" size={18} color="#F7CA21" />
          <Text className="flex-1 ml-2 text-sm text-gray-900">{t.language}</Text>
          {LANGUAGES.map((l) => (
            <TouchableOpacity
              key={l.key}
              onPress={() => setLang(l.key)}
              className={`rounded-full px-3 py-1 ${lang === l.key ? "bg-[#F7CA21]" : ""}`}
            >
              <Text className="text-xs text-gray-900">{l.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* FAQ accordion */}
        {faqs.map((faq, i) => {
          const isOpen = open.includes(i);
          return (
            <View key={i} className="rounded-2xl border border-[#D5D9E4] overflow-hidden">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => toggle(i)}
                accessibilityState={{ expanded: isOpen }}
                className="flex-row items-center px-3 py-4"
              >
                <Text className="flex-1 mr-2 text-sm font-semibold text-gray-900">{faq.question}</Text>
                <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color="#1f2937" />
              </TouchableOpacity>
              {isOpen && (
                <View className="bg-[#F8F9FB] border-t border-[#D5D9E4] px-3 py-3">
                  {faq.answer}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Footer buttons */}
      <View
        className="flex-row px-4 pt-3 border-t border-[#D5D9E4]"
        style={{ gap: 12, paddingBottom: insets.bottom + 16 }}
      >
        <TouchableOpacity
          onPress={makeCall}
          className="flex-1 flex-row items-center justify-center rounded-full border border-gray-900 py-3"
        >
          <FontAwesome6 name="phone" size={16} color="#111827" />
          <Text className="ml-2 font-semibold text-gray-900">{t.call}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="flex-1 flex-row items-center justify-center rounded-full bg-[#F7CA21] py-3"
        >
          <Ionicons name="checkmark" size={20} color="#111827" />
          <Text className="ml-1 font-semibold text-gray-900">{t.ok}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default CashHandOverGuidelines;