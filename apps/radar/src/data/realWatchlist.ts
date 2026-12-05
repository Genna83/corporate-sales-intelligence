import realWatchlistData from "./realWatchlist.json";
import { Account, BusinessInfo } from "../types/domain";

export const REAL_WATCHLIST_ACCOUNTS: Account[] =
  realWatchlistData as Account[];

export const BUSINESS_INFO_BY_ID: Record<string, BusinessInfo> =
  REAL_WATCHLIST_ACCOUNTS.reduce<Record<string, BusinessInfo>>((acc, item) => {
    if (item && item.id && item.businessInfo) {
      acc[item.id] = item.businessInfo;
    }
    return acc;
  }, {});

export default REAL_WATCHLIST_ACCOUNTS;
