export type TransactionType="income"|"expense";
export type Transaction={id:string;user_id:string;category_id:string|null;type:TransactionType;amount:number;description:string|null;transaction_date:string};
export function calculateBalance(openingBalance:number,transactions:Transaction[]) {
  return transactions.reduce((balance,tx)=>balance+(tx.type==="income"?Number(tx.amount):-Number(tx.amount)),openingBalance);
}
export function formatIDR(value:number) {
  return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(value);
}
