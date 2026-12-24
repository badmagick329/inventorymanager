'use client';

import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';

import { TanStackTable } from '@/app/app/items/_table/TanStackTable';
import { usePersistedTableState } from '@/app/app/items/_table/usePersistedTableState';
import { BaseTableState } from '@/app/app/items/_table/types';
import { SaleResponse } from '@/types';
import { useMemo } from 'react';

import { SalesTableToolbar } from './toolbar';
import { getSalesColumns } from './columns';

const defaultState: BaseTableState = {
  sorting: [],
  columnVisibility: {},
  pageSize: 10,
  pageIndex: 0,
};

export function SalesTanStackTable({
  locationId,
  orderId,
  sales,
}: {
  locationId: string;
  orderId: string;
  sales: SaleResponse[];
}) {
  const [tableState, setTableState] = usePersistedTableState<BaseTableState>(
    `items/${locationId}/order/${orderId}/salesTableState`,
    defaultState
  );

  const columns = useMemo(
    () => getSalesColumns({ locationId, orderId }),
    [locationId, orderId]
  );
  const table = useReactTable({
    data: sales,
    columns,
    getRowId: (sale) => sale.id.toString(),
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: (updater) => {
      const sorting =
        typeof updater === 'function' ? updater(tableState.sorting) : updater;
      setTableState({ ...tableState, sorting });
    },
    onColumnVisibilityChange: (updater) => {
      const columnVisibility =
        typeof updater === 'function'
          ? updater(tableState.columnVisibility)
          : updater;
      setTableState({ ...tableState, columnVisibility });
    },
    onPaginationChange: (updater) => {
      const current = {
        pageIndex: tableState.pageIndex,
        pageSize: tableState.pageSize,
      };
      const pagination = typeof updater === 'function' ? updater(current) : updater;
      setTableState({
        ...tableState,
        pageIndex: pagination.pageIndex,
        pageSize: pagination.pageSize,
      });
    },
    state: {
      sorting: tableState.sorting,
      columnVisibility: tableState.columnVisibility,
      pagination: {
        pageIndex: tableState.pageIndex,
        pageSize: tableState.pageSize,
      },
    },
  });

  return (
    <div className='max-w-full overflow-x-auto'>
      <SalesTableToolbar table={table} />
      <TanStackTable
        table={table}
        tableTestId='sales-table'
        rowTestId='sales-table-row'
        emptyMessage='No sales added'
      />
    </div>
  );
}

