import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Alert,
} from "react-native";
import { StackNavigationProp } from "@react-navigation/stack";
import { RootStackParamList } from "@/types/types";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import axios from "axios";
import environment from "@/environment/environment";
import AsyncStorage from "@react-native-async-storage/async-storage";
import CustomHeader from "@/component/common/CustomHeader";
import { formatNumberWithCommas } from "@/utils/formatNumberWithCommas";
import { FontAwesome6, Ionicons } from "@expo/vector-icons";
import LoadingPage from "@/component/common/LoadingPage";
import LottieView from "lottie-react-native";
import { AlertModal } from "@/component/common/AlertModal";

type CashHandOverNavigationProp = StackNavigationProp<
  RootStackParamList,
  "CashHandOver"
>;

interface OrderCashItem {
  id: string;
  orderId: string;
  received: number;
  earned: number;
}

const CashHandOver: React.FC = () => {
  const navigation = useNavigation<CashHandOverNavigationProp>();

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [orders, setOrders] = useState<OrderCashItem[]>([]);

  const [returnOrders, setReturnOrders] = useState<number>(0);
  const [todoOrders, setTodoOrders] = useState<number>(0);
  const [holdOrders, setHoldOrders] = useState<number>(0);
  const [onTheWayOrders, setOnTheWayOrders] = useState<number>(0);

  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletLoaded, setWalletLoaded] = useState<boolean>(false);

  const [alertVisible, setAlertVisible] = useState<boolean>(false);
  const [alertTitle, setAlertTitle] = useState<string>("");
  const [alertMessage, setAlertMessage] = useState<string>("");
  const [alertType, setAlertType] = useState<"success" | "error">("error");

  const totalReceived = orders.reduce((sum, o) => sum + o.received, 0);
  const isDue = walletBalance < 0;

  // Negative wallet (due) is added, positive wallet (extra) is reduced
  const totalToPay = Math.max(
    0,
    Math.round((totalReceived - walletBalance) * 100) / 100,
  );
  const payNote = isDue
    ? "Received Today + Outstanding"
    : walletBalance > 0
      ? "Received Today - Previous Extra"
      : "Received Today";

  const pendingCategories = [
    { key: "todo", count: todoOrders, label: "Pending Order" },
    { key: "hold", count: holdOrders, label: "Hold Order" },
    { key: "ongoing", count: onTheWayOrders, label: "On The Way Order" },
    { key: "return", count: returnOrders, label: "Return Order" },
  ].filter((c) => c.count > 0);

  const hasPendingOrders = pendingCategories.length > 0;

  const loadCashHandOverData = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        Alert.alert("Error", "Please login again");
        setWalletBalance(0);
        setWalletLoaded(true);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };

      const receivedCashPromise = axios
        .get(`${environment.API_BASE_URL}api/home/get-received-cash`, {
          headers,
        })
        .then((response) => {
          if (response.data.status === "success") {
            const validItems = (response.data.data || [])
              .filter((item: any) => parseFloat(item.amount) > 0)
              .map((item: any) => ({
                id: String(item.id),
                orderId: item.invoNo || `#${item.orderId}`,
                received: parseFloat(item.amount) || 0,
                earned: parseFloat(item.earned) || 0,
              }));

            setOrders(validItems);
          } else {
            Alert.alert("Error", "Failed to fetch received cash");
          }
        })
        .catch((error: any) => {
          console.log("Error fetching cash hand over data:", error);
          Alert.alert(
            "Error",
            error.response?.data?.message || "Failed to fetch data",
          );
          setOrders([]);
        });

      const amountStatusPromise = axios
        .get(`${environment.API_BASE_URL}api/home/get-amount`, { headers })
        .then((response) => {
          if (response.data.status === "success") {
            const data = response.data.data || {};
            setReturnOrders(data.returnOrders || 0);
            setTodoOrders(data.todoOrders || 0);
            setHoldOrders(data.holdOrders || 0);
            setOnTheWayOrders(data.onTheWayOrders || 0);
          }
        })
        .catch((error: any) => {
          console.log("Error fetching amount status data:", error);
        });

      // Wallet balance comes from collectionofficer.walletBalance (display only)
      // Use fetch() (same as Profile.tsx) to avoid React Native axios Brotli decompression issues on Vercel
      const walletBalancePromise = fetch(
        `${environment.API_BASE_URL}api/auth/get-profile`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      )
        .then(async (response) => {
          const data = await response.json();
          const rawBalance = data?.data?.walletBalance;
          if (response.ok && rawBalance !== undefined && rawBalance !== null) {
            setWalletBalance(Number(rawBalance) || 0);
          }
        })
        .catch((error: any) => {
          console.log("Error fetching wallet balance:", error);
        })
        .finally(() => {
          setWalletLoaded(true);
        });

      await Promise.all([
        receivedCashPromise,
        amountStatusPromise,
        walletBalancePromise,
      ]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCashHandOverData();
    }, [loadCashHandOverData]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadCashHandOverData();
  };

  const handleHelp = () => {
    navigation.navigate("CashHandOverGuidelines", {
      amount: totalReceived,
      outstandingDue: -walletBalance,
    });
  };

  const handleUploadSlip = () => {
    if (hasPendingOrders) {
      const summary = pendingCategories
        .map((c) => `${c.count} ${c.label}${c.count === 1 ? "" : "s"}`)
        .join(", ");
      setAlertType("error");
      setAlertTitle("Pending Orders");
      setAlertMessage(
        `You still have ${summary}. Please complete, receive, or clear these first before uploading the transfer slip.`,
      );
      setAlertVisible(true);
      return;
    }

    navigation.navigate("UploadBankTransferSlip", {
      amount: totalToPay,
      codAmount: totalReceived,
      outstandingDue: -walletBalance,
    });
  };

  return (
    <View className="flex-1 bg-white">
      <CustomHeader
        title="Received Cash"
        navigation={navigation}
        sideWidth={64}
        rightComponent={
          <TouchableOpacity
            onPress={handleHelp}
            disabled={loading || !walletLoaded}
            className="flex-row items-center"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="help-circle" size={20} color="#1877F2" />
            <Text className="ml-1 text-sm text-[#1877F2]">Help</Text>
          </TouchableOpacity>
        }
      />

      {loading ? (
        <LoadingPage
          message="Loading Cash Received Details"
          fullScreen={true}
        />
      ) : orders.length === 0 && walletBalance === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-gray-400 text-sm">
            --No Cash Received Today--
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1 px-4 pt-4"
            contentContainerStyle={{ paddingBottom: 24 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {/* Summary cards */}
            <View className="flex-row justify-center" style={{ gap: 16 }}>
              <View className="w-[47%] rounded-2xl border border-[#D5D9E4] items-center p-3">
                <LottieView
                  source={require("@/assets/json/coin.json")}
                  style={{ width: 40, height: 40 }}
                  autoPlay
                  loop
                />
                <Text className="text-xs">Total Received</Text>
                <Text className="text-lg font-bold mt-1">
                  Rs. {formatNumberWithCommas(totalReceived)}
                </Text>
                <View className="bg-[#FEF3D4] rounded-full px-3 py-0.5 mt-2">
                  <Text className="text-[11px] text-[#7A4A0E]">
                    Total : {orders.length}{" "}
                    {orders.length === 1 ? "Order" : "Orders"}
                  </Text>
                </View>
              </View>

              {/* Wallet card: only when the balance is not 0 */}
              {walletBalance !== 0 && (
                <View className="w-[47%] rounded-2xl border border-[#D5D9E4] items-center p-3">
                  <LottieView
                    source={require("@/assets/json/wallet.json")}
                    style={{ width: 40, height: 40 }}
                    autoPlay
                    loop
                  />
                  <Text className="text-xs">My Wallet</Text>
                  <Text
                    className={`text-lg font-bold mt-1 ${
                      isDue ? "text-[#A3222D]" : "text-[#2E7D46]"
                    }`}
                  >
                    {isDue ? "- " : ""}Rs.{" "}
                    {formatNumberWithCommas(Math.abs(walletBalance))}
                  </Text>
                  <View
                    className={`rounded-full px-3 py-0.5 mt-2 ${
                      isDue ? "bg-[#FDE4E4]" : "bg-[#C6FADB]"
                    }`}
                  >
                    <Text
                      className={`text-[11px] ${
                        isDue ? "text-[#A3222D]" : "text-[#377D46]"
                      }`}
                    >
                      {isDue ? "Previous Due" : "Previous Extra"}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Order list or empty cash message */}
            {orders.length === 0 ? (
              <View className="items-center justify-center py-12 px-6">
                <Text className="text-gray-400 text-sm">
                  --No Cash Received Today--
                </Text>
              </View>
            ) : (
              <View className="mt-4" style={{ gap: 12 }}>
                {orders.map((order) => (
                  <View
                    key={order.id}
                    className="rounded-2xl border border-[#D5D9E4] overflow-hidden"
                  >
                    <View className="px-3 pt-3 pb-2">
                      <Text className="text-sm text-[#4E4E4E]">
                        Order ID : #{order.orderId.replace(/^#/, "")}
                      </Text>
                    </View>

                    <View className="h-px bg-[#D5D9E4]" />

                    <View className="px-3 py-3">
                      <Text className="text-sm text-[#415069]">Received :</Text>
                      <Text className="text-base font-semibold text-gray-900">
                        Rs. {formatNumberWithCommas(order.received)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Total and upload button */}
          {(orders.length > 0 || isDue) && (
            <View className="px-4 pb-6 pt-3 bg-white border-t border-[#D5D9E4]">
              <View className="flex-row items-center justify-between px-3 mb-3">
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-semibold text-gray-900">
                    Total Need to Pay
                  </Text>
                  <Text className="text-[11px] text-gray-900">{payNote}</Text>
                </View>
                <Text className="text-lg font-bold text-gray-900">
                  {walletLoaded
                    ? `Rs. ${formatNumberWithCommas(totalToPay)}`
                    : "..."}
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleUploadSlip}
                disabled={!walletLoaded}
                className="bg-[#F7CA21] rounded-full py-3.5 flex-row items-center justify-center"
                style={{
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.3,
                  shadowRadius: 4,
                  elevation: 5,
                }}
              >
                <FontAwesome6 name="upload" size={18} color="#1f2937" />
                <Text className="text-gray-900 font-semibold">
                  {"  "}Upload Transfer Slip
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      )}

      <AlertModal
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        autoClose={true}
      />
    </View>
  );
};

export default CashHandOver;