import { PropsWithChildren, useEffect } from 'react';
import '@/app.css';
import { maybeDevAutoLogin } from '@/lib/dev-url-login';
import { Preset } from './presets';

const App = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    maybeDevAutoLogin();
  }, []);
  return <Preset>{children}</Preset>;
};

export default App;
