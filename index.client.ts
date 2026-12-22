import { Platform } from "react-native";
import { newlineKeys } from "./client/web";

export default function contribute() {
  return newlineKeys(Platform.OS);
}
