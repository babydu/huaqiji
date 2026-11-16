import { PropsWithChildren, useEffect } from 'react';
import '@/app.css';
import { maybeDevAutoLogin } from '@/lib/dev-url-login';
import { maybeSeedSampleData } from '@/lib/sample-bootstrap';
import { Preset } from './presets';

const App = ({ children }: PropsWithChildren) => {
  useEffect(() => {
    maybeDevAutoLogin();
    maybeSeedSampleData();
  }, []);
  return <Preset>{children}</Preset>;
};

export default App;
