import { useContext } from "react";
import WorkbookContext from "../context";

const useWorkbook = () => useContext(WorkbookContext);

export default useWorkbook;
