import { PropsWithChildren, useEffect } from 'react';
import '@/app.css';
import { maybeDevUrlLogin } from '@/lib/dev-url-login';
import { Preset } from './presets';

const App = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    maybeDevUrlLogin();
  }, []);
  return <Preset>{children}</Preset>;
};

export default App;
