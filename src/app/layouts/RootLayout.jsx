import { Outlet, ScrollRestoration, useNavigation } from 'react-router-dom';

// Корневой layout: полоса прогресса во время переходов (loader'ы работают)
// и восстановление прокрутки при «Назад/Вперёд».
export default function RootLayout() {
  const navigation = useNavigation();
  return (
    <>
      {navigation.state !== 'idle' && <div className="nav-progress" role="progressbar" aria-label="Loading page" />}
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
