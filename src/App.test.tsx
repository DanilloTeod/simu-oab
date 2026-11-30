import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

it('renderiza a aplicação', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByText('Simu OAB')).toBeInTheDocument();
});
