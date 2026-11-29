import { Button, Container, EmptyState } from '../components/ui.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <Container className="py-16">
      <EmptyState emoji="🧭" title="We couldn't find that page" action={<Button to="/">Back to home</Button>}>
        The link may be broken or the page may have moved.
      </EmptyState>
    </Container>
  );
}
