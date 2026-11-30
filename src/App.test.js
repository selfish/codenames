import { act, fireEvent, render, screen, within } from '@testing-library/react';
import MapCard from './components/map-card';

const normalizeColor = color => {
  const style = document.createElement('div').style;
  style.backgroundColor = color;
  return style.backgroundColor;
};

const countCellsByColor = (cells, color) =>
  cells.filter(cell => cell.style.backgroundColor === normalizeColor(color)).length;

const advanceTime = async (ms) => {
  await act(async () => { jest.advanceTimersByTime(ms); });
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('starts with an enabled randomize control and no exposed result', () => {
  render(<MapCard />);

  expect(screen.getByRole('button', { name: 'Randomize', busy: false })).toBeEnabled();
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test.each([[0, 'Red'], [0.99, 'Blue']])('exposes a completed 5 × 5 key card for %s (%s starts)', async (random, team) => {
  jest.useFakeTimers();
  jest.spyOn(Math, 'random').mockReturnValue(random);
  render(<MapCard />);

  const randomizeButton = screen.getByRole('button', { name: 'Randomize' });
  fireEvent.click(randomizeButton);
  for (let shuffle = 0; shuffle < 6; shuffle += 1) await advanceTime(300);
  await advanceTime(500);

  expect(randomizeButton).toBeEnabled();
  expect(screen.getByRole('heading', { name: `${team} Starts` })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(`Map generated. ${team} Starts.`);

  const cells = screen.getAllByTestId('map-cell');
  expect(cells).toHaveLength(25);
  expect(countCellsByColor(cells, '#111111')).toBe(1);
  expect(countCellsByColor(cells, '#e6dfa7')).toBe(7);

  const teamCounts = [
    countCellsByColor(cells, '#dc4347'),
    countCellsByColor(cells, '#3c83b1'),
  ].sort();
  expect(teamCounts).toEqual([8, 9]);

  const table = screen.getByRole('table', { name: 'Generated key card' });
  const rows = within(table).getAllByRole('row');
  expect(rows).toHaveLength(5);
  const colorLabels = new Map([
    ['#111111', 'Assassin'], ['#dc4347', 'Red'], ['#3c83b1', 'Blue'], ['#e6dfa7', 'Neutral'],
  ].map(([color, label]) => [normalizeColor(color), label]));
  rows.forEach((row, i) => {
    const rowCells = within(row).getAllByRole('cell');
    expect(rowCells).toEqual(cells.slice(i * 5, (i + 1) * 5));
    rowCells.forEach(cell => {
      expect(cell).toHaveAccessibleName(colorLabels.get(cell.style.backgroundColor));
    });
  });
});

test('hides animation frames and announces completion only, including repeated starting teams', async () => {
  jest.useFakeTimers();
  jest.spyOn(Math, 'random').mockReturnValue(0);
  render(<MapCard />);

  const randomizeButton = screen.getByRole('button', { name: 'Randomize' });
  const status = screen.getByRole('status');
  const expectGenerating = () => {
    expect(screen.getByRole('button', { name: 'Randomize', busy: true })).toBeDisabled();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toBeEmptyDOMElement();
  };

  for (let round = 0; round < 2; round += 1) {
    fireEvent.click(randomizeButton);
    expectGenerating();
    for (let shuffle = 0; shuffle < 6; shuffle += 1) {
      await advanceTime(300);
      expectGenerating();
    }
    await advanceTime(499);
    expectGenerating();
    await advanceTime(1);
    expect(screen.getByRole('button', { name: 'Randomize', busy: false })).toBeEnabled();
    expect(status).toHaveTextContent(/^Map generated\. Red Starts\.$/);
  }
});
