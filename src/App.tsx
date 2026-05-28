import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Devices from "@/pages/Devices";
import Program from "@/pages/Program";
import Parameters from "@/pages/Parameters";
import Preview from "@/pages/Preview";
import Logs from "@/pages/Logs";
import UpgradeTasks from "@/pages/UpgradeTasks";
import Ledger from "@/pages/Ledger";
import Compare from "@/pages/Compare";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/devices" element={<Devices />} />
          <Route path="/program" element={<Program />} />
          <Route path="/parameters" element={<Parameters />} />
          <Route path="/preview" element={<Preview />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/upgrade-tasks" element={<UpgradeTasks />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="/compare" element={<Compare />} />
        </Route>
      </Routes>
    </Router>
  );
}
