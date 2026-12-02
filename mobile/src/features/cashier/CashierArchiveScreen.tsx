import { ActivityIndicator, ScrollView, View } from "react-native";
import { C } from "@/src/core/theme/palette";
import { useCashierScreen } from "./hooks/useCashierScreen";
import OpenShiftModal from "./components/OpenShiftModal";
import CashMovementModal from "./components/CashMovementModal";
import OpenShiftPrompt from "./components/OpenShiftPrompt";
import CurrentShiftCard from "./components/CurrentShiftCard";
import CashMovementList from "./components/CashMovementList";
import ShiftHistory from "./components/ShiftHistory";
import CloseShiftModal from "./components/CloseShiftModal";

export default function CashierArchiveScreen() {
  const {
    currentShift,
    movements,
    closedShifts,
    historyDate,
    setHistoryDate,
    isLoading,
    openShift,
    addMovement,
    showOpenModal,
    setShowOpenModal,
    showMovementModal,
    setShowMovementModal,
    showCloseModal,
    setShowCloseModal,
    totals,
    cashCount,
    setCashCount,
    nequiCount,
    setNequiCount,
    dCash,
    dNequi,
    isClosing,
    cancelCloseShift,
    handleCloseShift,
  } = useCashierScreen();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#ff5722" />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ padding: 16 }}>
        {currentShift?.status === "open" ? (
          <>
            <CurrentShiftCard
              shift={currentShift}
              totals={totals}
              onMovement={() => setShowMovementModal(true)}
              onClose={() => setShowCloseModal(true)}
            />
            <CashMovementList movements={movements} />
          </>
        ) : (
          <OpenShiftPrompt onPress={() => setShowOpenModal(true)} />
        )}

        <ShiftHistory
  shifts={closedShifts}
  historyDate={historyDate}
  onChangeDate={setHistoryDate}
/>
      </View>

      <OpenShiftModal
        visible={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        onOpen={openShift}
      />
      <CashMovementModal
        visible={showMovementModal}
        onClose={() => setShowMovementModal(false)}
        onAdd={addMovement}
      />
      <CloseShiftModal
        visible={showCloseModal}
        totals={totals}
        cashCount={cashCount}
        nequiCount={nequiCount}
        dCash={dCash}
        dNequi={dNequi}
        isClosing={isClosing}
        onCashCountChange={setCashCount}
        onNequiCountChange={setNequiCount}
        onDismiss={() => setShowCloseModal(false)}
        onCancel={cancelCloseShift}
        onConfirm={handleCloseShift}
      />
    </ScrollView>
  );
}
