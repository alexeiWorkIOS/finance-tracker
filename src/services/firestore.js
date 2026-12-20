/**
 * MyCashᵖʳᵒ: Firestore collection refs.
 * A sync space replaces the personal collections while it is active.
 */
import { collection, db } from "../config/firebase.js";
import { state } from "../state/store.js";

export const getCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "transactions") : collection(db, "users", state.currentUser.uid, "transactions");
export const getCatCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "categories") : collection(db, "users", state.currentUser.uid, "categories");
export const getDebtCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "debts") : collection(db, "users", state.currentUser.uid, "debts");
export const getGoalCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "goals") : collection(db, "users", state.currentUser.uid, "goals");
export const getPropertyCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "properties") : collection(db, "users", state.currentUser.uid, "properties");
export const getPropertyBillCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "propertyBills") : collection(db, "users", state.currentUser.uid, "propertyBills");
export const getPropertyMeterCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "propertyMeters") : collection(db, "users", state.currentUser.uid, "propertyMeters");
export const getPropertyRequisiteCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "propertyRequisites") : collection(db, "users", state.currentUser.uid, "propertyRequisites");
export const getRecCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "recurring") : collection(db, "users", state.currentUser.uid, "recurring");
export const getCreditCol = () => state.syncCode ? collection(db, "spaces", state.syncCode, "credits") : collection(db, "users", state.currentUser.uid, "credits");

/** Общая коллекция раздела: в синхронизации — пространство, иначе — личные данные. */
export const getUserCol = name => state.syncCode ? collection(db, "spaces", state.syncCode, name) : collection(db, "users", state.currentUser.uid, name);
