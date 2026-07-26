import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import TicTacToe   from "./pages/TicTacToe";
import MtgSimulator from "./pages/MtgSimulator";
import PackFeed    from "./pages/PackFeed";
import Rivals      from "./pages/Rivals";
import Dodgeball   from "./pages/Dodgeball";
import SlimeSports from "./pages/SlimeSports";
import ArcadeGame  from "./pages/ArcadeGame";
import Arcade      from "./pages/Arcade";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <Routes>
        <Route path="/"    element={<Arcade />} />
        <Route path="/game" element={<TicTacToe />} />
        <Route path="/mtg"  element={<MtgSimulator />} />
        <Route path="/feed"        element={<PackFeed />} />
        <Route path="/rivals"      element={<Rivals />} />
        <Route path="/arcade"      element={<ArcadeGame />} />
        <Route path="/dodgeball"   element={<Dodgeball />} />
        <Route path="/slimesports" element={<SlimeSports />} />
        <Route path="*"    element={<Arcade />} />
      </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
