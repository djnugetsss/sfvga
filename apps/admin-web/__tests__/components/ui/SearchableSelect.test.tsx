import { fireEvent, render, screen } from '@testing-library/react';
import { SearchableSelect } from '@/components/ui/SearchableSelect';

describe('SearchableSelect', () => {
  beforeEach(() => { window.scrollTo = jest.fn(); });
  const options = [
    { value: 'one', label: 'Asha Patel', description: '+1 818-555-0101' },
    { value: 'two', label: 'Rohan Shah', description: '+1 818-555-0102' },
  ];

  it('filters members inside the dropdown and selects the matching member', () => {
    const onChange = jest.fn();
    render(
      <SearchableSelect
        label="Member"
        value=""
        options={options}
        onChange={onChange}
        searchPlaceholder="Search members…"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Member' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search members…' }), {
      target: { value: 'Rohan' },
    });

    expect(screen.queryByRole('option', { name: /Asha Patel/ })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Rohan Shah/ }));
    expect(onChange).toHaveBeenCalledWith('two');
  });

  it('matches a member by phone number', () => {
    render(
      <SearchableSelect
        label="Member"
        value=""
        options={options}
        onChange={jest.fn()}
        searchPlaceholder="Search members…"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Member' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search members…' }), {
      target: { value: '0101' },
    });

    expect(screen.getByRole('option', { name: /Asha Patel/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Rohan Shah/ })).toBeNull();
  });
});

it('locks the outer page and restores focus when the member picker closes', () => {
  render(<SearchableSelect label="Member" value="" options={[]} onChange={jest.fn()} />);
  const trigger = screen.getByRole('button', { name: 'Member' });
  fireEvent.click(trigger);
  expect(screen.getByRole('dialog', { name: 'Member' })).toBeTruthy();
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  expect(document.activeElement).toBe(trigger);
});
