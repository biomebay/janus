export interface paths {
    "/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Return static welcome HTML */
        get: operations["getIndex"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get health */
        get: operations["getHealth"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get ready */
        get: operations["getHealthReady"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/app/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get app options */
        get: operations["getAppOptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/app/dictionaries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get app dictionaries */
        get: operations["getAppDictionaries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/app/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get app library */
        get: operations["getAppLibrary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/validate/nickname/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Validate nickname */
        get: operations["getValidateNicknameByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/validate/ban": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get ban status */
        get: operations["getValidateBan"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create store item */
        post: operations["postPrivatedStoreItemCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/image": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload a store item image */
        post: operations["postPrivatedStoreItemImage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a store item for editing */
        get: operations["getPrivatedStoreItemById"];
        put?: never;
        post?: never;
        /** Delete store item */
        delete: operations["deletePrivatedStoreItemById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List store items for the panel */
        get: operations["getPrivatedStoreItemList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/editable-fields": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get editable store item fields */
        get: operations["getPrivatedStoreItemEditable-fields"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/store/item/{id}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Edit store item */
        post: operations["postPrivatedStoreItemByIdEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get players list */
        get: operations["getPrivatedUserList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/restrict/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restrict player */
        post: operations["postPrivatedUserRestrictCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/restrict/remove": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Unrestrict player */
        delete: operations["deletePrivatedUserRestrictRemove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/roles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Change player role */
        post: operations["postPrivatedUserRoles"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/auth/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Register player */
        post: operations["postPrivatedUserAuthRegister"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/auth/unregister": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Unregister player */
        post: operations["postPrivatedUserAuthUnregister"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/auth/invite": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Invite player */
        post: operations["postPrivatedUserAuthInvite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player by nickname */
        get: operations["getPrivatedUserByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/role/{id}/permission/add": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add permission to role */
        post: operations["postPrivatedRoleByIdPermissionAdd"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/role/{id}/permission/remove": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove permission from role */
        delete: operations["deletePrivatedRoleByIdPermissionRemove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/role/{id}/permission/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List role permissions */
        get: operations["getPrivatedRoleByIdPermissionList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/role/{id}/permissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get role permissions */
        get: operations["getPrivatedRoleByIdPermissions"];
        /** Update role permissions */
        put: operations["putPrivatedRoleByIdPermissions"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/role/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List roles */
        get: operations["getPrivatedRoleList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/news/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List news articles */
        get: operations["getPrivatedNewsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/news/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a news article */
        post: operations["postPrivatedNewsCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/news/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a news article */
        delete: operations["deletePrivatedNewsById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/news/{id}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Update a news article */
        post: operations["postPrivatedNewsByIdEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/banners/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a banner */
        post: operations["postPrivatedBannersCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/banners/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a banner */
        delete: operations["deletePrivatedBannersById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/banners/{id}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Edit a banner */
        post: operations["postPrivatedBannersByIdEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/events/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create an event */
        post: operations["postPrivatedEventsCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/events/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete an event */
        delete: operations["deletePrivatedEventsById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/history/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get history list */
        get: operations["getPrivatedHistoryList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/history/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get history events */
        get: operations["getPrivatedHistoryEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/dictionaries/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all dictionaries */
        get: operations["getPrivatedDictionariesList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/dictionaries/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a dictionary entry */
        post: operations["postPrivatedDictionariesCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/dictionaries/{id}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Edit a dictionary entry */
        post: operations["postPrivatedDictionariesByIdEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/dictionaries/{id}/remove": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a dictionary entry */
        delete: operations["deletePrivatedDictionariesByIdRemove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/socials/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List linkable socials */
        get: operations["getPrivatedSocialsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/socials/{value}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Toggle a linkable social */
        post: operations["postPrivatedSocialsByValueEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/lands/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List lands for the admin panel */
        get: operations["getPrivatedLandsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/lands/eligible-players": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List players without a land */
        get: operations["getPrivatedLandsEligible-players"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/lands/random": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a random land */
        post: operations["postPrivatedLandsRandom"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/lands/manual": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a manually configured land */
        post: operations["postPrivatedLandsManual"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/lands/{ulid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a land as an admin */
        delete: operations["deletePrivatedLandsByUlid"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List launcher releases */
        get: operations["getPrivatedReleases"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/releases/{channel}/{version}/{platform}/{file}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download a launcher release artifact */
        get: operations["getPrivatedReleasesByChannelByVersionByPlatformByFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/wallet": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a player wallet */
        get: operations["getPrivatedEconomyWallet"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/ledger": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a player ledger */
        get: operations["getPrivatedEconomyLedger"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/adjust": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Adjust a player balance */
        post: operations["postPrivatedEconomyAdjust"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/refund": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Refund a game order */
        post: operations["postPrivatedEconomyRefund"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/migrate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Migrate plugin balances into wallets */
        post: operations["postPrivatedEconomyMigrate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/rates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List exchange rates */
        get: operations["getPrivatedEconomyRates"];
        put?: never;
        /** Add an exchange rate */
        post: operations["postPrivatedEconomyRates"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/rates/convert": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview a currency conversion */
        get: operations["getPrivatedEconomyRatesConvert"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/rates/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete an exchange rate */
        delete: operations["deletePrivatedEconomyRatesById"];
        options?: never;
        head?: never;
        /** Update an exchange rate */
        patch: operations["patchPrivatedEconomyRatesById"];
        trace?: never;
    };
    "/privated/economy/reconciliation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Reconcile wallets with plugin balances */
        get: operations["getPrivatedEconomyReconciliation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List payment orders */
        get: operations["getPrivatedEconomyOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/economy/report": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Economy faucet, sink and payments report */
        get: operations["getPrivatedEconomyReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/accounts/{nickname}/legal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get account legal details */
        get: operations["getPrivatedAccountsByNicknameLegal"];
        /** Set purchase limits */
        put: operations["putPrivatedAccountsByNicknameLegal"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/accounts/{nickname}/age-band": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Set a player age band */
        put: operations["putPrivatedAccountsByNicknameAge-band"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/accounts/{nickname}/parental-consent": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record a parental consent */
        post: operations["postPrivatedAccountsByNicknameParental-consent"];
        /** Revoke a parental consent */
        delete: operations["deletePrivatedAccountsByNicknameParental-consent"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/payments/offers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List store offers */
        get: operations["getPrivatedPaymentsOffers"];
        put?: never;
        /** Publish a store offer */
        post: operations["postPrivatedPaymentsOffers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/payments/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List payment providers for the panel */
        get: operations["getPrivatedPaymentsProviders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/payments/providers/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Toggle a payment provider */
        put: operations["putPrivatedPaymentsProvidersByProvider"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/payments/orders/{orderId}/chargeback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Set a manual chargeback state */
        put: operations["putPrivatedPaymentsOrdersByOrderIdChargeback"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/servers/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List servers with their descriptions */
        get: operations["getPrivatedServers"];
        put?: never;
        /** Create a server: runtime, availability and presentation */
        post: operations["postPrivatedServers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/servers/client-versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List client versions with published content */
        get: operations["getPrivatedServersClient-versions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/servers/resource-packs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List resource packs published in the content manifest */
        get: operations["getPrivatedServersResource-packs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/servers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a server with its description */
        get: operations["getPrivatedServersById"];
        put?: never;
        post?: never;
        /** Delete a server from the catalog */
        delete: operations["deletePrivatedServersById"];
        options?: never;
        head?: never;
        /** Update a server: availability, runtime and presentation */
        patch: operations["patchPrivatedServersById"];
        trace?: never;
    };
    "/privated/user/{nickname}/skin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Reject a player skin */
        delete: operations["deletePrivatedUserByNicknameSkin"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/user/{nickname}/skins": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Reject all player skins */
        delete: operations["deletePrivatedUserByNicknameSkins"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/content/{page}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the draft and published site content */
        get: operations["getPrivatedContentByPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/content/{page}/{locale}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Save a draft of site content */
        put: operations["putPrivatedContentByPageByLocale"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/content/{page}/{locale}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish the site content draft */
        post: operations["postPrivatedContentByPageByLocalePublish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/content/{page}/{locale}/discard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Discard the site content draft */
        post: operations["postPrivatedContentByPageByLocaleDiscard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/resourcepack/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List uploaded resource pack versions */
        get: operations["getPrivatedResourcepack"];
        put?: never;
        /** Upload a resource pack archive (max 100 MB) */
        post: operations["postPrivatedResourcepack"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/resourcepack/{id}/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish a resource pack version or roll back to it */
        post: operations["postPrivatedResourcepackByIdCurrent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/resourcepack/adopt": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Adopt and publish the pack already stored at the canonical path */
        post: operations["postPrivatedResourcepackAdopt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/rules/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the editable project rules */
        get: operations["getPrivatedRulesList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/rules/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update a project rules category */
        put: operations["putPrivatedRulesById"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/faq/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List FAQ entries for the panel */
        get: operations["getPrivatedFaqList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/faq/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a FAQ entry */
        post: operations["postPrivatedFaqCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/faq/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a FAQ entry */
        delete: operations["deletePrivatedFaqById"];
        options?: never;
        head?: never;
        /** Update a FAQ entry */
        patch: operations["patchPrivatedFaqById"];
        trace?: never;
    };
    "/privated/anticheat/flags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List anticheat flags */
        get: operations["getPrivatedAnticheatFlags"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/anticheat/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Anticheat flags grouped by check */
        get: operations["getPrivatedAnticheatSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/anticheat/action": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Kick, ban or exempt a flagged player */
        post: operations["postPrivatedAnticheatAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/tasks/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List tasks for the panel */
        get: operations["getPrivatedTasksList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/tasks/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a task */
        post: operations["postPrivatedTasksCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/tasks/{id}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Update a task */
        post: operations["postPrivatedTasksByIdEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/tasks/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a task */
        delete: operations["deletePrivatedTasksById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/api/keys/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create an API key */
        post: operations["postPrivatedApiKeysCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/api/keys/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all API keys */
        get: operations["getPrivatedApiKeysList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/api/keys/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete an API key */
        delete: operations["deletePrivatedApiKeysById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/permissions/list/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all permissions */
        get: operations["getPrivatedPermissionsListAll"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/permissions/list/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List permissions by role */
        get: operations["getPrivatedPermissionsListById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/options/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List all options */
        get: operations["getPrivatedOptionsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/options/{name}/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Update an option */
        post: operations["postPrivatedOptionsByNameEdit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/volume/buckets/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List buckets */
        get: operations["getPrivatedVolumeBucketsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/volume/buckets/{bucket}/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get bucket details */
        get: operations["getPrivatedVolumeBucketsByBucket"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/volume/buckets/{bucket}/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List bucket objects */
        get: operations["getPrivatedVolumeBucketsByBucketList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/volume/buckets/{bucket}/presign": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Presign a bucket object */
        get: operations["getPrivatedVolumeBucketsByBucketPresign"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/metrics/players": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player presence metrics */
        get: operations["getPrivatedMetricsPlayers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/metrics/players/stream": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Stream player presence events */
        get: operations["getPrivatedMetricsPlayersStream"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/privated/panel/manifest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get panel manifest */
        get: operations["getPrivatedPanelManifest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/service/cron": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get cron tasks */
        get: operations["getServiceCron"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/force/init/skin/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getForceInitSkinByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/news/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get news list */
        get: operations["getNewsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/news/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get news single */
        get: operations["getNewsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rules/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get rules list */
        get: operations["getRulesList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rules/tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get rules tags */
        get: operations["getRulesTags"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/servers-with-map": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get servers with map */
        get: operations["getServers-with-map"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/launcher/session/ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Issue a join ticket for the launcher */
        post: operations["postLauncherSessionTicket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/launcher/session/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verify and consume a join ticket (proxy gate) */
        post: operations["postLauncherSessionVerify"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/launcher": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Launcher builds */
        get: operations["getLauncher"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/launcher/{platform}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download launcher */
        get: operations["getLauncherByPlatform"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/random-fact": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get random fact */
        get: operations["getRandom-fact"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/banner/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get banner list */
        get: operations["getBannerList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/banner/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get latest banner */
        get: operations["getBannerLatest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/banner/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get banner by id */
        get: operations["getBannerById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/banner/view/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** View banner */
        post: operations["postBannerViewById"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wiki/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get wiki categories */
        get: operations["getWikiCategories"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wiki/category/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get wiki category */
        get: operations["getWikiCategoryByName"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wiki/access": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Who may edit the wiki */
        get: operations["getWikiAccess"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/misc/currencies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getMiscCurrencies"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/misc/socials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getMiscSocials"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/misc/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getMiscById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/avatars/{file}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Player head image */
        get: operations["getAvatarsByFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/static/manifest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get presigned content manifest */
        get: operations["getStaticManifest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/releases/download/{platform}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download the latest launcher build for a platform */
        get: operations["getReleasesDownloadByPlatform"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/releases/{channel}/{version}/{platform}/{file}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download a launcher release artifact */
        get: operations["getReleasesByChannelByVersionByPlatformByFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Yggdrasil API metadata */
        get: operations["getYggdrasil"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/authserver/authenticate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Exchange a launcher session for a game token */
        post: operations["postYggdrasilAuthserverAuthenticate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/authserver/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Refresh a game token */
        post: operations["postYggdrasilAuthserverRefresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/authserver/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate a game token */
        post: operations["postYggdrasilAuthserverValidate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/authserver/invalidate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Invalidate a game token */
        post: operations["postYggdrasilAuthserverInvalidate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/authserver/signout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Sign a player out (launcher owns sessions) */
        post: operations["postYggdrasilAuthserverSignout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/sessionserver/session/minecraft/join": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record a client join for hasJoined */
        post: operations["postYggdrasilSessionserverSessionMinecraftJoin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/sessionserver/session/minecraft/hasJoined": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Session check used by the proxy */
        get: operations["getYggdrasilSessionserverSessionMinecraftHasJoined"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/sessionserver/session/minecraft/profile/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Profile by UUID */
        get: operations["getYggdrasilSessionserverSessionMinecraftProfileById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/yggdrasil/api/profiles/minecraft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Bulk profile lookup */
        post: operations["postYggdrasilApiProfilesMinecraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/site/content": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get published site content for pages */
        get: operations["getSiteContent"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/site/content/{page}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get published content for one site page */
        get: operations["getSiteContentByPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/site/gallery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get landing gallery */
        get: operations["getSiteGallery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/site/access": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Who may edit site content */
        get: operations["getSiteAccess"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/faq": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the public FAQ for a page */
        get: operations["getFaq"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/basic": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login */
        post: operations["postAuthLoginBasic"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/2fa": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Complete two-factor login */
        post: operations["postAuthLogin2fa"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate QR code */
        post: operations["postAuthLoginQrGenerate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm QR code */
        post: operations["postAuthLoginQrConfirm"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/decline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decline QR code */
        post: operations["postAuthLoginQrDecline"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Callback */
        get: operations["getAuthLoginQrCallback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create session */
        post: operations["postAuthLoginQrCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/qr/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Validate QR code */
        get: operations["getAuthLoginQrValidate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/login/game/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate game code */
        post: operations["postAuthLoginGameGenerate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/client/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Launcher login */
        post: operations["postAuthClientLogin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/client/login/2fa": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Complete launcher two-factor login */
        post: operations["postAuthClientLogin2fa"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/client/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Validate launcher session */
        get: operations["getAuthClientValidate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/client/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Change the launcher account password */
        patch: operations["patchAuthClientPassword"];
        trace?: never;
    };
    "/auth/client/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Launcher logout */
        post: operations["postAuthClientLogout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/invalidate-session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Invalidate session */
        post: operations["postAuthInvalidate-session"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/register/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Register */
        post: operations["postAuthRegister"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/link/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Check registration link */
        get: operations["getAuthLinkCheck"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/link/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept registration link */
        post: operations["postAuthLinkAccept"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/validate-session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Validate session */
        get: operations["getAuthValidate-session"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/2fa/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get two-factor status */
        get: operations["getAuth2faStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/2fa/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start two-factor setup */
        post: operations["postAuth2faSetup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/2fa/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm two-factor setup */
        post: operations["postAuth2faConfirm"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/2fa/disable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Disable two-factor */
        post: operations["postAuth2faDisable"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/session/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get session list */
        get: operations["getAuthSessionList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/session/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get current session */
        get: operations["getAuthSessionCurrent"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/session/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get login history */
        get: operations["getAuthSessionHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/session/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete all sessions */
        delete: operations["deleteAuthSessionAll"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/session/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete session by id */
        delete: operations["deleteAuthSessionById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/devices/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List launcher devices */
        get: operations["getAuthDevices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/devices/enroll": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enroll a launcher device */
        post: operations["postAuthDevicesEnroll"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/devices/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve a pending launcher device */
        post: operations["postAuthDevicesByIdApprove"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/devices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke a launcher device */
        delete: operations["deleteAuthDevicesById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get me */
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/rating/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get rating list */
        get: operations["getServerRatingList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/rating/{by}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get rating by */
        get: operations["getServerRatingByBy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/lands/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get lands list */
        get: operations["getServerLandsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/lands/{ulid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get land by ulid */
        get: operations["getServerLandsByUlid"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update a land description as its owner */
        patch: operations["patchServerLandsByUlid"];
        trace?: never;
    };
    "/server/lands/similar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get lands similar */
        get: operations["getServerLandsSimilar"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/lands/{ulid}/banner": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload a land banner as its owner */
        post: operations["postServerLandsByUlidBanner"];
        /** Remove a land banner as its owner */
        delete: operations["deleteServerLandsByUlidBanner"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/lands/{ulid}/gallery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add a land gallery image as its owner */
        post: operations["postServerLandsByUlidGallery"];
        /** Remove a land gallery image as its owner */
        delete: operations["deleteServerLandsByUlidGallery"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get server runtime catalog */
        get: operations["getServerCatalog"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/resourcepack/meta": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current resource pack URL and SHA-1 */
        get: operations["getServerResourcepackMeta"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get server status */
        get: operations["getServerStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/events/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List events */
        get: operations["getServerEventsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/events/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get event by id */
        get: operations["getServerEventsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/task/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get tasks list */
        get: operations["getServerTaskList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/task/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get task by id */
        get: operations["getServerTaskById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload skin */
        post: operations["postServerSkinUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/download/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download skin */
        get: operations["getServerSkinDownloadByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/set": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Set skin (deprecated)
         * @deprecated
         */
        get: operations["getServerSkinSet"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Set current skin */
        put: operations["putServerSkinCurrent"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/{skinName}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove own skin from history
         * @description Deleting the current skin clears the selection and refreshes the live player.
         */
        delete: operations["deleteServerSkinBySkinName"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skin/history/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get skin history
         * @description Paginated with ?cursor=<offset>&limit=<1..100>; the next offset is returned in x-next-cursor.
         */
        get: operations["getServerSkinHistoryByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/referrals/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List referrals */
        get: operations["getServerReferralsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/referrals/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get referral stats */
        get: operations["getServerReferralsMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/referrals/link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create referral link */
        post: operations["postServerReferralsLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/ranks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get earned rank progress */
        get: operations["getServerRanks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/players/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Search players by nickname
         * @description Prefix search with an optional donate group filter; paginated by nickname cursor.
         */
        get: operations["getServerPlayersSearch"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/player/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player profile */
        get: operations["getServerPlayerByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/stats/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getServerStatsByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/skills/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getServerSkillsByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/activity/now/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get activity now */
        get: operations["getServerActivityNowByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/activity/summary/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get activity summary */
        get: operations["getServerActivitySummaryByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/activity/daily/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get daily player activity
         * @description Returns one UTC day per entry for the last ?days=7..365 (default 365).
         */
        get: operations["getServerActivityDailyByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/achievements/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get achievements by player */
        get: operations["getServerAchievementsByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/achievements/meta": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get achievements meta */
        get: operations["getServerAchievementsMeta"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/location/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player location */
        get: operations["getServerLocationByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/seems-like/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get seems players */
        get: operations["getServerSeems-likeByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get balance */
        get: operations["getServerBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/add": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add player social */
        post: operations["postServerSocialsAdd"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/add/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getServerSocialsAddList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/add/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getServerSocialsAddEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/{social}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete player social */
        delete: operations["deleteServerSocialsBySocial"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/available": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player socials available */
        get: operations["getServerSocialsAvailable"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/socials/list/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player socials */
        get: operations["getServerSocialsListByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/item/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get store item */
        get: operations["getStoreItemById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get store items */
        get: operations["getStoreItems"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/cart/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get cart list */
        get: operations["getStoreCartList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/cart/price": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get cart price */
        get: operations["getStoreCartPrice"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/cart/add/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add item to cart */
        post: operations["postStoreCartAddById"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/cart/remove/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove item from cart */
        delete: operations["deleteStoreCartRemoveById"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/cart/edit/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Edit item in cart */
        post: operations["postStoreCartEditById"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/order/internal/create": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["postStoreOrderInternalCreate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/order/internal/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List game orders */
        get: operations["getStoreOrderInternalList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/store/order/internal/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a game order */
        get: operations["getStoreOrderInternalById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Quote a top-up amount */
        get: operations["getPaymentsQuote"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/offers/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current store offer */
        get: operations["getPaymentsOffersCurrent"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/return": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Return from a payment provider */
        get: operations["getPaymentsReturn"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List payment providers */
        get: operations["getPaymentsProviders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/invoice": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a payment invoice */
        post: operations["postPaymentsInvoice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List my payment orders */
        get: operations["getPaymentsOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/orders/{orderId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get one of my payment orders */
        get: operations["getPaymentsOrdersByOrderId"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/orders/{orderId}/refund": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Refund a payment */
        post: operations["postPaymentsOrdersByOrderIdRefund"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/fake/{orderId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPaymentsFakeByOrderId"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/fake/{orderId}/pay": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["postPaymentsFakeByOrderIdPay"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/fake/{orderId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["postPaymentsFakeByOrderIdCancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/webhook/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Payment provider webhook */
        post: operations["postPaymentsWebhookByProvider"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rate/list/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get player likes */
        get: operations["getRateListByNickname"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rate/{nickname}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rate player */
        post: operations["postRateByNickname"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account/legal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get account legal status */
        get: operations["getAccountLegal"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account/legal/age-band": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Confirm the account is an adult */
        put: operations["putAccountLegalAge-band"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete account */
        delete: operations["deleteAccount"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Change password */
        patch: operations["patchAccountPassword"];
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: never;
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getIndex: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getHealth: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @constant */
                            status: "OK";
                            uptime: number;
                        };
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SHUTTING_DOWN
                         * @enum {string}
                         */
                        error: "SHUTTING_DOWN";
                    };
                };
            };
        };
    };
    getHealthReady: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            timestamp: string;
                            services: {
                                databases: {
                                    name: string;
                                    /**
                                     * @default mysql
                                     * @enum {string}
                                     */
                                    dialect: "mysql" | "postgres" | "mariadb";
                                    healthy: boolean;
                                    error?: unknown;
                                }[];
                            };
                        };
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default DB_CONNECTION_FAILED
                         * @enum {string}
                         */
                        error: "DB_CONNECTION_FAILED" | "DB_UNAVAILABLE" | "UNKNOWN" | "SHUTTING_DOWN";
                    };
                };
            };
        };
    };
    getAppOptions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            flags: {
                                isBanner: boolean;
                                isBanned: boolean;
                                isPof: boolean;
                                isAuthed: boolean;
                                isWhitelisted: boolean;
                            };
                            state: {
                                /**
                                 * @default staging
                                 * @enum {string}
                                 */
                                stage: "staging" | "prod";
                            };
                        };
                    };
                };
            };
        };
    };
    getAppDictionaries: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            [key: string]: string;
                        } | null) | null;
                    };
                };
            };
        };
    };
    getAppLibrary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            list: {
                                url: string;
                                /** Format: date-time */
                                created_at: string;
                                id: number;
                                title: (string | null) | null;
                            }[];
                        };
                    };
                };
            };
        };
    };
    getValidateNicknameByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: "OK" | null;
                    };
                };
            };
        };
    };
    getValidateBan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            /** Format: date-time */
                            created_at: string;
                            nickname: string;
                            reason: (string | null) | null;
                        } | null) | null;
                    };
                };
            };
        };
    };
    postPrivatedStoreItemCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPrivatedStoreItemImage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            key: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedStoreItemById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    deletePrivatedStoreItemById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                        };
                    };
                };
            };
        };
    };
    getPrivatedStoreItemList: {
        parameters: {
            query: {
                endCursor?: string;
                category?: "all" | "donate" | "event";
                wallet: "CHARISM" | "BELKOIN" | "ALL";
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                description: (string | null) | null;
                                imageUrl: string;
                                type: string;
                                value: string;
                                currency: string;
                                price: number;
                                content: unknown;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    "getPrivatedStoreItemEditable-fields": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPrivatedStoreItemByIdEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getPrivatedUserList: {
        parameters: {
            query: {
                asc?: boolean | string;
                startCursor?: string;
                endCursor?: string;
                limit: number;
                sort?: "abc" | "created_at" | "role";
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                nickname: string;
                                lower_case_nickname: string;
                                uuid: string;
                                created_at: Record<string, never> | string | number;
                                avatar: string;
                                player: ({
                                    id: number;
                                } | null) | null;
                                role: ({
                                    id: number;
                                    name: string;
                                } | null) | null;
                                skin: ({
                                    skin_identifier: string;
                                    skin_variant: (string | null) | null;
                                    timestamp: number;
                                    skin_url: (string | null) | null;
                                    skin_head_url: (string | null) | null;
                                }[] | null) | null;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedUserRestrictCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
                "multipart/form-data": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ok: boolean;
                            type: "unlogin" | ("ban" | "unban" | "unmute" | "mute" | "kick") | ("change_role" | "reset");
                            payload: string[];
                            failed?: string[];
                        };
                    };
                };
            };
        };
    };
    deletePrivatedUserRestrictRemove: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
                "multipart/form-data": {
                    /**
                     * @default ban
                     * @enum {string}
                     */
                    type: "ban" | "unban" | "unmute" | "mute" | "kick";
                    nicknames: string[];
                    args: {
                        reason?: string;
                        time?: string;
                    };
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ok: boolean;
                            type: "unlogin" | ("ban" | "unban" | "unmute" | "mute" | "kick") | ("change_role" | "reset");
                            payload: string[];
                            failed?: string[];
                        };
                    };
                };
            };
        };
    };
    postPrivatedUserRoles: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default change_role
                     * @enum {string}
                     */
                    type: "change_role" | "reset";
                    nicknames: string[];
                    targetRoleId: number;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default change_role
                     * @enum {string}
                     */
                    type: "change_role" | "reset";
                    nicknames: string[];
                    targetRoleId: number;
                };
                "multipart/form-data": {
                    /**
                     * @default change_role
                     * @enum {string}
                     */
                    type: "change_role" | "reset";
                    nicknames: string[];
                    targetRoleId: number;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ok: boolean;
                            type: "unlogin" | ("ban" | "unban" | "unmute" | "mute" | "kick") | ("change_role" | "reset");
                            payload: string[];
                            failed?: string[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedUserAuthRegister: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                    password: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                    password: string;
                };
                "multipart/form-data": {
                    nickname: string;
                    password: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            /** Format: date-time */
                            created_at: string;
                        };
                    };
                };
            };
        };
    };
    postPrivatedUserAuthUnregister: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                } & {
                    /** @default false */
                    strict: boolean;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                } & {
                    /** @default false */
                    strict: boolean;
                };
                "multipart/form-data": {
                    nickname: string;
                } & {
                    /** @default false */
                    strict: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedUserAuthInvite: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                };
                "multipart/form-data": {
                    nickname: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            token: string;
                            /** Format: date-time */
                            expires_at: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedUserByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            lower_case_nickname: string;
                            uuid: string;
                            created_at: Record<string, never> | string | number;
                            avatar: string;
                            player: ({
                                id: number;
                            } | null) | null;
                            role: ({
                                id: number;
                                name: string;
                            } | null) | null;
                            skin: ({
                                skin_identifier: string;
                                skin_variant: (string | null) | null;
                                timestamp: number;
                                skin_url: (string | null) | null;
                                skin_head_url: (string | null) | null;
                            }[] | null) | null;
                        };
                    };
                };
            };
        };
    };
    postPrivatedRoleByIdPermissionAdd: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    permissions: number[];
                };
                "application/x-www-form-urlencoded": {
                    permissions: number[];
                };
                "multipart/form-data": {
                    permissions: number[];
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: number;
                    };
                };
            };
        };
    };
    deletePrivatedRoleByIdPermissionRemove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    permissions: number[];
                };
                "application/x-www-form-urlencoded": {
                    permissions: number[];
                };
                "multipart/form-data": {
                    permissions: number[];
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
        };
    };
    getPrivatedRoleByIdPermissionList: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            role_id: number;
                            permissions: {
                                id: number;
                                /** @enum {string} */
                                name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            }[];
                        };
                    };
                };
            };
        };
    };
    getPrivatedRoleByIdPermissions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            role_id: number;
                            all: {
                                id: number;
                                /** @enum {string} */
                                name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            }[];
                            accessed: {
                                id: number;
                                /** @enum {string} */
                                name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            }[];
                            restricted: {
                                id: number;
                                /** @enum {string} */
                                name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            }[];
                        };
                    };
                };
            };
        };
    };
    putPrivatedRoleByIdPermissions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    add?: number[];
                    remove?: number[];
                };
                "application/x-www-form-urlencoded": {
                    add?: number[];
                    remove?: number[];
                };
                "multipart/form-data": {
                    add?: number[];
                    remove?: number[];
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            added: number;
                            removed: number;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default PERMISSION_CONFLICT
                         * @enum {string}
                         */
                        error: "PERMISSION_CONFLICT" | "CANNOT_EDIT_OWN_ROLE" | "UNKNOWN_PERMISSION" | "PERMISSION_ESCALATION" | "LAST_ROLES_UPDATE";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default ROLE_NOT_FOUND
                         * @enum {string}
                         */
                        error: "ROLE_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedRoleList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            name: string;
                        }[];
                    };
                };
            };
        };
    };
    getPrivatedNewsList: {
        parameters: {
            query: {
                asc?: boolean | string;
                endCursor?: string;
                limit: number;
                searchQuery?: string;
                content?: boolean | string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPrivatedNewsCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            imageUrl: string;
                            /** Format: date-time */
                            created_at: string;
                            title: string;
                            description: string;
                            content?: unknown;
                            creator: {
                                nickname: string;
                                avatar: string;
                            };
                        };
                    };
                };
            };
        };
    };
    deletePrivatedNewsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
        };
    };
    postPrivatedNewsByIdEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            imageUrl: string;
                            /** Format: date-time */
                            created_at: string;
                            title: string;
                            description: string;
                            content?: unknown;
                            creator: {
                                nickname: string;
                                avatar: string;
                            };
                        };
                    };
                };
            };
        };
    };
    postPrivatedBannersCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    title: string;
                    description?: string;
                    href: {
                        title: string;
                        value: string;
                    };
                };
                "application/x-www-form-urlencoded": {
                    title: string;
                    description?: string;
                    href: {
                        title: string;
                        value: string;
                    };
                };
                "multipart/form-data": {
                    title: string;
                    description?: string;
                    href: {
                        title: string;
                        value: string;
                    };
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            /** Format: date-time */
                            created_at: string;
                            description: (string | null) | null;
                            href: {
                                title: string;
                                value: string;
                            };
                        };
                    };
                };
            };
        };
    };
    deletePrivatedBannersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
        };
    };
    postPrivatedBannersByIdEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description";
                    value: string;
                }[];
                "application/x-www-form-urlencoded": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description";
                    value: string;
                }[];
                "multipart/form-data": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description";
                    value: string;
                }[];
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            description: (string | null) | null;
                            /** Format: date-time */
                            created_at: string;
                            href_title: string;
                            href_value: string;
                        };
                    };
                };
            };
        };
    };
    postPrivatedEventsCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default game
                     * @enum {string}
                     */
                    type: "game" | "log" | "system";
                    title: string;
                    initiator: string;
                    /** @default null */
                    description: (string | null) | null;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default game
                     * @enum {string}
                     */
                    type: "game" | "log" | "system";
                    title: string;
                    initiator: string;
                    /** @default null */
                    description: (string | null) | null;
                };
                "multipart/form-data": {
                    /**
                     * @default game
                     * @enum {string}
                     */
                    type: "game" | "log" | "system";
                    title: string;
                    initiator: string;
                    /** @default null */
                    description: (string | null) | null;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            type: string;
                            title: string;
                            content: {
                                /** Format: date-time */
                                created_at: string;
                                description: (string | null) | null;
                                initiator: string;
                            };
                        };
                    };
                };
            };
        };
    };
    deletePrivatedEventsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default ITEM_NOT_FOUND
                         * @enum {string}
                         */
                        error: "ITEM_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedHistoryList: {
        parameters: {
            query?: {
                limit?: number;
                endCursor?: string;
                initiator?: string;
                event?: string;
                severity?: "info" | "warning" | "danger";
                from?: string;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                created_at: string;
                                event: string;
                                initiator: string;
                                metadata: unknown;
                                severity: string;
                                source: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "INVALID_DATE" | "INVALID_CURSOR";
                    };
                };
            };
        };
    };
    getPrivatedHistoryEvents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getPrivatedDictionariesList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            value: string;
                            /** Format: date-time */
                            created_at: string;
                            key: string;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedDictionariesCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
                "multipart/form-data": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            value: string;
                            /** Format: date-time */
                            created_at: string;
                            id: number;
                            key: string;
                        };
                    };
                };
            };
        };
    };
    postPrivatedDictionariesByIdEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
                "multipart/form-data": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    key: "title" | "key";
                    value: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            key: string;
                            value: string;
                            /** Format: date-time */
                            created_at: string;
                            id: number;
                        };
                    };
                };
            };
        };
    };
    deletePrivatedDictionariesByIdRemove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
        };
    };
    getPrivatedSocialsList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            value: string;
                            title: string;
                            isAvailable: boolean;
                        }[];
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedSocialsByValueEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                value: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    isAvailable: boolean;
                };
                "application/x-www-form-urlencoded": {
                    isAvailable: boolean;
                };
                "multipart/form-data": {
                    isAvailable: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            value: string;
                            title: string;
                            isAvailable: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SOCIAL_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SOCIAL_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedLandsList: {
        parameters: {
            query: {
                asc?: boolean | string;
                endCursor?: string;
                limit: number;
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                ulid: string;
                                name: string;
                                title: (string | null) | null;
                                type: string;
                                level: number;
                                /** Format: date-time */
                                created_at: string;
                                world: string;
                                server: string;
                                owner: ({
                                    uuid: string;
                                    nickname: string;
                                    chunks: number;
                                    avatar: string;
                                } | null) | null;
                                members: {
                                    uuid: string;
                                    nickname: string;
                                    chunks: number;
                                    avatar: string;
                                }[];
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    "getPrivatedLandsEligible-players": {
        parameters: {
            query: {
                limit: number;
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            uuid: string;
                            nickname: string;
                            avatar: string;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedLandsRandom: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    players: string[];
                    chunks?: string | number;
                    name?: string;
                    title?: string;
                };
                "application/x-www-form-urlencoded": {
                    players: string[];
                    chunks?: string | number;
                    name?: string;
                    title?: string;
                };
                "multipart/form-data": {
                    players: string[];
                    chunks?: string | number;
                    name?: string;
                    title?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ulid: string;
                            name: string;
                            title: (string | null) | null;
                            type: string;
                            level: number;
                            /** Format: date-time */
                            created_at: string;
                            world: string;
                            server: string;
                            owner: ({
                                uuid: string;
                                nickname: string;
                                chunks: number;
                                avatar: string;
                            } | null) | null;
                            members: {
                                uuid: string;
                                nickname: string;
                                chunks: number;
                                avatar: string;
                            }[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedLandsManual: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    players: string[];
                    name: string;
                    title?: string;
                    type: string;
                    level?: string | number;
                    chunks?: string | number;
                    stats?: {
                        kills: string | number;
                        deaths: string | number;
                        wins: string | number;
                        defeats: string | number;
                        captures: string | number;
                    };
                };
                "application/x-www-form-urlencoded": {
                    players: string[];
                    name: string;
                    title?: string;
                    type: string;
                    level?: string | number;
                    chunks?: string | number;
                    stats?: {
                        kills: string | number;
                        deaths: string | number;
                        wins: string | number;
                        defeats: string | number;
                        captures: string | number;
                    };
                };
                "multipart/form-data": {
                    players: string[];
                    name: string;
                    title?: string;
                    type: string;
                    level?: string | number;
                    chunks?: string | number;
                    stats?: {
                        kills: string | number;
                        deaths: string | number;
                        wins: string | number;
                        defeats: string | number;
                        captures: string | number;
                    };
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ulid: string;
                            name: string;
                            title: (string | null) | null;
                            type: string;
                            level: number;
                            /** Format: date-time */
                            created_at: string;
                            world: string;
                            server: string;
                            owner: ({
                                uuid: string;
                                nickname: string;
                                chunks: number;
                                avatar: string;
                            } | null) | null;
                            members: {
                                uuid: string;
                                nickname: string;
                                chunks: number;
                                avatar: string;
                            }[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    deletePrivatedLandsByUlid: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default LAND_NOT_FOUND
                         * @enum {string}
                         */
                        error: "LAND_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedReleases: {
        parameters: {
            query?: {
                channel?: "prod" | "dev";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            channel: string;
                            version: string;
                            pub_date: (string | null) | null;
                            notes: string;
                            latest: boolean;
                            platforms: {
                                platform: string;
                                files: {
                                    name: string;
                                    size: number;
                                    checksum: (string | null) | null;
                                }[];
                            }[];
                        }[];
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedReleasesByChannelByVersionByPlatformByFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                channel: string;
                version: string;
                platform: string;
                file: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getPrivatedEconomyWallet: {
        parameters: {
            query: {
                nickname: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            BELKOIN: number;
                            CHARISM: number;
                            refundable: {
                                BELKOIN: number;
                                CHARISM: number;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "PLAYER_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedEconomyLedger: {
        parameters: {
            query: {
                nickname: string;
                limit?: string;
                endCursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                created_at: string;
                                nickname: string;
                                currency: string;
                                delta: number;
                                balance_after: number;
                                reason: string;
                                order_id: (string | null) | null;
                                actor: (string | null) | null;
                                metadata: unknown;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "INVALID_CURSOR";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "PLAYER_NOT_FOUND";
                    };
                };
            };
        };
    };
    postPrivatedEconomyAdjust: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    currency: "BELKOIN" | "CHARISM";
                    /**
                     * @default credit
                     * @enum {string}
                     */
                    operation: "credit" | "debit";
                    amount: string | number;
                    reason: string;
                    idempotencyKey: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    currency: "BELKOIN" | "CHARISM";
                    /**
                     * @default credit
                     * @enum {string}
                     */
                    operation: "credit" | "debit";
                    amount: string | number;
                    reason: string;
                    idempotencyKey: string;
                };
                "multipart/form-data": {
                    nickname: string;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    currency: "BELKOIN" | "CHARISM";
                    /**
                     * @default credit
                     * @enum {string}
                     */
                    operation: "credit" | "debit";
                    amount: string | number;
                    reason: string;
                    idempotencyKey: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            currency: string;
                            balance: number;
                            duplicate: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "INSUFFICIENT_FUNDS" | "PLAYER_NOT_IN_GAME";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "PLAYER_NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ADJUSTMENT_IN_PROGRESS";
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "PLAYER_STATUS_UNAVAILABLE";
                    };
                };
            };
        };
    };
    postPrivatedEconomyRefund: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    orderId: string;
                    reason: string;
                };
                "application/x-www-form-urlencoded": {
                    orderId: string;
                    reason: string;
                };
                "multipart/form-data": {
                    orderId: string;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            refunded: {
                                currency: string;
                                amount: number;
                                balance: number;
                                duplicate: boolean;
                            }[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "CHARISM_REFUND_MANUAL";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ORDER_NOT_FOUND";
                    };
                };
            };
        };
    };
    postPrivatedEconomyMigrate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    cursor?: string;
                    limit?: string | number;
                };
                "application/x-www-form-urlencoded": {
                    cursor?: string;
                    limit?: string | number;
                };
                "multipart/form-data": {
                    cursor?: string;
                    limit?: string | number;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            scanned: number;
                            migrated: number;
                            skipped: number;
                            nextCursor: (string | null) | null;
                        };
                    };
                };
            };
        };
    };
    getPrivatedEconomyRates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            current: {
                                id: number;
                                from_currency: string;
                                to_currency: string;
                                rate: string;
                                spread: string;
                                effective_from: string;
                                created_at: string;
                                disabled: boolean;
                            }[];
                            history: {
                                id: number;
                                from_currency: string;
                                to_currency: string;
                                rate: string;
                                spread: string;
                                effective_from: string;
                                created_at: string;
                                disabled: boolean;
                            }[];
                        };
                    };
                };
            };
        };
    };
    postPrivatedEconomyRates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to: "RUB" | "BELKOIN" | "CHARISM";
                    rate: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to: "RUB" | "BELKOIN" | "CHARISM";
                    rate: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
                "multipart/form-data": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to: "RUB" | "BELKOIN" | "CHARISM";
                    rate: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            from_currency: string;
                            to_currency: string;
                            rate: string;
                            spread: string;
                            effective_from: string;
                            created_at: string;
                            disabled: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "SAME_CURRENCY" | "INVALID_DATE";
                    };
                };
            };
        };
    };
    getPrivatedEconomyRatesConvert: {
        parameters: {
            query: {
                amount: string;
                from: "RUB" | "BELKOIN" | "CHARISM";
                to: "RUB" | "BELKOIN" | "CHARISM";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            amount: number;
                            rate: number;
                            rawRate: number;
                            spread: number;
                            path: string[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "INVALID_AMOUNT" | "RATE_NOT_FOUND";
                    };
                };
            };
        };
    };
    deletePrivatedEconomyRatesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            from_currency: string;
                            to_currency: string;
                            rate: string;
                            spread: string;
                            effective_from: string;
                            created_at: string;
                            disabled: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "RATE_NOT_FOUND";
                    };
                };
            };
        };
    };
    patchPrivatedEconomyRatesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from?: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to?: "RUB" | "BELKOIN" | "CHARISM";
                    rate?: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from?: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to?: "RUB" | "BELKOIN" | "CHARISM";
                    rate?: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
                "multipart/form-data": {
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    from?: "RUB" | "BELKOIN" | "CHARISM";
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    to?: "RUB" | "BELKOIN" | "CHARISM";
                    rate?: number;
                    spread?: number;
                    effectiveFrom?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            from_currency: string;
                            to_currency: string;
                            rate: string;
                            spread: string;
                            effective_from: string;
                            created_at: string;
                            disabled: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "INVALID_DATE";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "RATE_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedEconomyReconciliation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            balances: {
                                at: string;
                                checked: number;
                                mismatchCount: number;
                                lotMismatch: number;
                                missingPlugin: number;
                                pendingProjection: number;
                                mismatches: {
                                    nickname: string;
                                    currency: string;
                                    wallet: number;
                                    plugin: number;
                                    delta: number;
                                    /**
                                     * @default wallet_ahead
                                     * @enum {string}
                                     */
                                    direction: "wallet_ahead" | "plugin_ahead";
                                }[];
                                lotMismatches: {
                                    nickname: string;
                                    currency: string;
                                    wallet: number;
                                    lots: number;
                                    delta: number;
                                }[];
                                missing: {
                                    nickname: string;
                                    currency: string;
                                }[];
                                pluginOnly: {
                                    nickname: string;
                                    currency: string;
                                    plugin: number;
                                }[];
                            };
                            jobs: {
                                pending: number;
                                failed: number;
                                stuck: number;
                                oldestPendingAt: (string | null) | null;
                                failedSamples: {
                                    orderId: string;
                                    kind: string;
                                    error: (string | null) | null;
                                    attempts: number;
                                }[];
                            };
                        };
                    };
                };
            };
        };
    };
    getPrivatedEconomyOrders: {
        parameters: {
            query?: {
                status?: string;
                nickname?: string;
                provider?: string;
                sort?: "date" | "amount";
                order?: "asc" | "desc";
                limit?: string;
                endCursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                orderId: string;
                                nickname: string;
                                provider: string;
                                status: string;
                                amountMinor: number;
                                currency: string;
                                belkoin: number;
                                refundableBelkoin: number;
                                createdAt: string;
                                expiresAt: string;
                                paidAt: (string | null) | null;
                                refundedAt: (string | null) | null;
                                refundStatus?: string;
                                chargebackStatus?: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "INVALID_CURSOR";
                    };
                };
            };
        };
    };
    getPrivatedEconomyReport: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            period: {
                                from: string;
                                to: string;
                            };
                            flows: {
                                rows: {
                                    currency: string;
                                    reason: string;
                                    inflow: number;
                                    outflow: number;
                                    net: number;
                                    operations: number;
                                }[];
                                totals: {
                                    [key: string]: {
                                        inflow: number;
                                        outflow: number;
                                        net: number;
                                    };
                                };
                            };
                            payments: {
                                orders: {
                                    [key: string]: number;
                                };
                                created: number;
                                succeeded: number;
                                refunded: number;
                                conversion: number;
                                revenueMinor: {
                                    [key: string]: number;
                                };
                                refundedMinor: {
                                    [key: string]: number;
                                };
                                netRevenueMinor: {
                                    [key: string]: number;
                                };
                                providerRefundsImplemented: boolean;
                                uniquePayers: number;
                                belkoinIssued: number;
                            };
                            whales: {
                                totalBelkoin: number;
                                topAmount: number;
                                topShare: number;
                                holders: number;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "INVALID_PERIOD";
                    };
                };
            };
        };
    };
    getPrivatedAccountsByNicknameLegal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            legal: {
                                accountId: number;
                                nickname: string;
                                ageBand: (string | null) | null;
                                purchasesBlocked: boolean;
                                dailyLimitMinor: (number | null) | null;
                                monthlyLimitMinor: (number | null) | null;
                                consentActive: boolean;
                                consentVersion: (string | null) | null;
                            };
                            consents: {
                                id: string;
                                version: string;
                                textHash: string;
                                confirmedBy: string;
                                confirmedAt: string;
                                revokedAt: (string | null) | null;
                                metadata: unknown;
                            }[];
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ACCOUNT_NOT_FOUND";
                    };
                };
            };
        };
    };
    putPrivatedAccountsByNicknameLegal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    purchasesBlocked: boolean;
                    dailyLimitMinor: ((string | number) | null) | null;
                    monthlyLimitMinor: ((string | number) | null) | null;
                };
                "application/x-www-form-urlencoded": {
                    purchasesBlocked: boolean;
                    dailyLimitMinor: ((string | number) | null) | null;
                    monthlyLimitMinor: ((string | number) | null) | null;
                };
                "multipart/form-data": {
                    purchasesBlocked: boolean;
                    dailyLimitMinor: ((string | number) | null) | null;
                    monthlyLimitMinor: ((string | number) | null) | null;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "ACCOUNT_NOT_FOUND" | "AGE_BAND_REQUIRED";
                    };
                };
            };
        };
    };
    "putPrivatedAccountsByNicknameAge-band": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
                "multipart/form-data": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "ACCOUNT_NOT_FOUND" | "INVALID_AGE_BAND";
                    };
                };
            };
        };
    };
    "postPrivatedAccountsByNicknameParental-consent": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: string;
                    textHash: string;
                    confirmedBy: string;
                };
                "application/x-www-form-urlencoded": {
                    version: string;
                    textHash: string;
                    confirmedBy: string;
                };
                "multipart/form-data": {
                    version: string;
                    textHash: string;
                    confirmedBy: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "ACCOUNT_NOT_FOUND" | "INVALID_AGE_BAND";
                    };
                };
            };
        };
    };
    "deletePrivatedAccountsByNicknameParental-consent": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ACCOUNT_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedPaymentsOffers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            version: string;
                            textHash: string;
                            textUrl: (string | null) | null;
                            effectiveFrom: string;
                            createdAt: string;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedPaymentsOffers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: string;
                    textHash: string;
                    textUrl?: string;
                    effectiveFrom: string;
                };
                "application/x-www-form-urlencoded": {
                    version: string;
                    textHash: string;
                    textUrl?: string;
                    effectiveFrom: string;
                };
                "multipart/form-data": {
                    version: string;
                    textHash: string;
                    textUrl?: string;
                    effectiveFrom: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "INVALID_EFFECTIVE_FROM";
                    };
                };
            };
        };
    };
    getPrivatedPaymentsProviders: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            currencies: string[];
                            configured: boolean;
                            enabled: boolean;
                            updatedAt: (string | null) | null;
                        }[];
                    };
                };
            };
        };
    };
    putPrivatedPaymentsProvidersByProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    enabled: boolean;
                };
                "application/x-www-form-urlencoded": {
                    enabled: boolean;
                };
                "multipart/form-data": {
                    enabled: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "UNKNOWN_PROVIDER";
                    };
                };
            };
        };
    };
    putPrivatedPaymentsOrdersByOrderIdChargeback: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default none
                     * @enum {string}
                     */
                    status: "none" | "pending" | "won" | "lost";
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default none
                     * @enum {string}
                     */
                    status: "none" | "pending" | "won" | "lost";
                };
                "multipart/form-data": {
                    /**
                     * @default none
                     * @enum {string}
                     */
                    status: "none" | "pending" | "won" | "lost";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            chargebackStatus?: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ORDER_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedServers: {
        parameters: {
            query?: {
                available?: boolean;
                excluded?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            fullname: string;
                            fullname_en: string;
                            description: (string | null) | null;
                            thumbnail: string;
                            origin: string;
                            available: boolean;
                            excluded: boolean;
                            is_default: boolean;
                            client_version: string;
                            client_mod: string;
                            java_major: number;
                            loader: string;
                            loader_version: (string | null) | null;
                            resource_pack: (string | null) | null;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedServers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    origin: string;
                    fullname: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
                "application/x-www-form-urlencoded": {
                    origin: string;
                    fullname: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
                "multipart/form-data": {
                    origin: string;
                    fullname: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            fullname: string;
                            fullname_en: string;
                            description: (string | null) | null;
                            thumbnail: string;
                            origin: string;
                            available: boolean;
                            excluded: boolean;
                            is_default: boolean;
                            client_version: string;
                            client_mod: string;
                            java_major: number;
                            loader: string;
                            loader_version: (string | null) | null;
                            resource_pack: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    "getPrivatedServersClient-versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: string[];
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    "getPrivatedServersResource-packs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            versions: string[];
                        }[];
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedServersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            fullname: string;
                            fullname_en: string;
                            description: (string | null) | null;
                            thumbnail: string;
                            origin: string;
                            available: boolean;
                            excluded: boolean;
                            is_default: boolean;
                            client_version: string;
                            client_mod: string;
                            java_major: number;
                            loader: string;
                            loader_version: (string | null) | null;
                            resource_pack: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    deletePrivatedServersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SERVER_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SERVER_NOT_FOUND";
                    };
                };
            };
        };
    };
    patchPrivatedServersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    fullname?: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version?: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader?: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major?: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
                "application/x-www-form-urlencoded": {
                    fullname?: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version?: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader?: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major?: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
                "multipart/form-data": {
                    fullname?: string;
                    fullname_en?: string;
                    description?: (string | null) | null;
                    thumbnail?: string;
                    available?: boolean;
                    excluded?: boolean;
                    is_default?: boolean;
                    client_version?: string;
                    /**
                     * @default fabric
                     * @enum {string}
                     */
                    loader?: "fabric" | "quilt" | "neoforge" | "forge" | "vanilla";
                    loader_version?: (string | null) | null;
                    java_major?: string | number;
                    resource_pack?: (string | null) | null;
                    /**
                     * @default required
                     * @enum {string}
                     */
                    client_mod?: "required" | "optional";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            fullname: string;
                            fullname_en: string;
                            description: (string | null) | null;
                            thumbnail: string;
                            origin: string;
                            available: boolean;
                            excluded: boolean;
                            is_default: boolean;
                            client_version: string;
                            client_mod: string;
                            java_major: number;
                            loader: string;
                            loader_version: (string | null) | null;
                            resource_pack: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    deletePrivatedUserByNicknameSkin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    skinName: string;
                };
                "application/x-www-form-urlencoded": {
                    skinName: string;
                };
                "multipart/form-data": {
                    skinName: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            removed: number;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SKIN_NOT_FOUND";
                    };
                };
            };
        };
    };
    deletePrivatedUserByNicknameSkins: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            removed: number;
                        };
                    };
                };
            };
        };
    };
    getPrivatedContentByPage: {
        parameters: {
            query?: {
                locale?: "ru" | "en";
            };
            header?: never;
            path: {
                page: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            page: string;
                            /**
                             * @default ru
                             * @enum {string}
                             */
                            locale: "ru" | "en";
                            draft: unknown;
                            published: unknown;
                            version: number;
                            updatedAt: (string | null) | null;
                            updatedBy: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    putPrivatedContentByPageByLocale: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                page: string;
                locale: "ru" | "en";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: string | number;
                    content: unknown;
                };
                "application/x-www-form-urlencoded": {
                    version: string | number;
                    content: unknown;
                };
                "multipart/form-data": {
                    version: string | number;
                    content: unknown;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            page: string;
                            /**
                             * @default ru
                             * @enum {string}
                             */
                            locale: "ru" | "en";
                            draft: unknown;
                            published: unknown;
                            version: number;
                            updatedAt: (string | null) | null;
                            updatedBy: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedContentByPageByLocalePublish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                page: string;
                locale: "ru" | "en";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: string | number;
                };
                "application/x-www-form-urlencoded": {
                    version: string | number;
                };
                "multipart/form-data": {
                    version: string | number;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            page: string;
                            /**
                             * @default ru
                             * @enum {string}
                             */
                            locale: "ru" | "en";
                            draft: unknown;
                            published: unknown;
                            version: number;
                            updatedAt: (string | null) | null;
                            updatedBy: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedContentByPageByLocaleDiscard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                page: string;
                locale: "ru" | "en";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: string | number;
                };
                "application/x-www-form-urlencoded": {
                    version: string | number;
                };
                "multipart/form-data": {
                    version: string | number;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            page: string;
                            /**
                             * @default ru
                             * @enum {string}
                             */
                            locale: "ru" | "en";
                            draft: unknown;
                            published: unknown;
                            version: number;
                            updatedAt: (string | null) | null;
                            updatedBy: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedResourcepack: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            current: ({
                                id: number;
                                sha1: string;
                                sha256: string;
                                size: number;
                                url: string;
                                stable_url: string;
                                minecraft: string[];
                                pack_format: (number | null) | null;
                                notes: (string | null) | null;
                                uploaded_by: (string | null) | null;
                                created_at: string;
                                is_current: boolean;
                            } | null) | null;
                            items: {
                                id: number;
                                sha1: string;
                                sha256: string;
                                size: number;
                                url: string;
                                stable_url: string;
                                minecraft: string[];
                                pack_format: (number | null) | null;
                                notes: (string | null) | null;
                                uploaded_by: (string | null) | null;
                                created_at: string;
                                is_current: boolean;
                            }[];
                        };
                    };
                };
            };
        };
    };
    postPrivatedResourcepack: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                    minecraft?: string;
                    notes?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            pack: {
                                id: number;
                                sha1: string;
                                sha256: string;
                                size: number;
                                url: string;
                                stable_url: string;
                                minecraft: string[];
                                pack_format: (number | null) | null;
                                notes: (string | null) | null;
                                uploaded_by: (string | null) | null;
                                created_at: string;
                                is_current: boolean;
                            };
                            warnings: string[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedResourcepackByIdCurrent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            sha1: string;
                            sha256: string;
                            size: number;
                            url: string;
                            stable_url: string;
                            minecraft: string[];
                            pack_format: (number | null) | null;
                            notes: (string | null) | null;
                            uploaded_by: (string | null) | null;
                            created_at: string;
                            is_current: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedResourcepackAdopt: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            sha1: string;
                            sha256: string;
                            size: number;
                            url: string;
                            stable_url: string;
                            minecraft: string[];
                            pack_format: (number | null) | null;
                            notes: (string | null) | null;
                            uploaded_by: (string | null) | null;
                            created_at: string;
                            is_current: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedRulesList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            /** Format: date-time */
                            created_at: string;
                            updated_at: (string | null) | null;
                            content: unknown;
                            category: string;
                        }[];
                    };
                };
            };
        };
    };
    putPrivatedRulesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    category?: string;
                    content?: unknown;
                };
                "application/x-www-form-urlencoded": {
                    category?: string;
                    content?: unknown;
                };
                "multipart/form-data": {
                    category?: string;
                    content?: unknown;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            /** Format: date-time */
                            created_at: string;
                            updated_at: (string | null) | null;
                            content: unknown;
                            category: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedFaqList: {
        parameters: {
            query?: {
                scope?: "home" | "support";
                locale?: "ru" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            scope: string;
                            locale: string;
                            question: string;
                            answer: string;
                            linkLabel: (string | null) | null;
                            linkHref: (string | null) | null;
                            position: number;
                            published: boolean;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedFaqCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale: "ru" | "en";
                    question: string;
                    answer: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale: "ru" | "en";
                    question: string;
                    answer: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
                "multipart/form-data": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale: "ru" | "en";
                    question: string;
                    answer: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            scope: string;
                            locale: string;
                            question: string;
                            answer: string;
                            linkLabel: (string | null) | null;
                            linkHref: (string | null) | null;
                            position: number;
                            published: boolean;
                        };
                    };
                };
            };
        };
    };
    deletePrivatedFaqById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    patchPrivatedFaqById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope?: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale?: "ru" | "en";
                    question?: string;
                    answer?: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope?: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale?: "ru" | "en";
                    question?: string;
                    answer?: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
                "multipart/form-data": {
                    /**
                     * @default home
                     * @enum {string}
                     */
                    scope?: "home" | "support";
                    /**
                     * @default ru
                     * @enum {string}
                     */
                    locale?: "ru" | "en";
                    question?: string;
                    answer?: string;
                    linkLabel?: (string | null) | null;
                    linkHref?: (string | null) | null;
                    published?: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            scope: string;
                            locale: string;
                            question: string;
                            answer: string;
                            linkLabel: (string | null) | null;
                            linkHref: (string | null) | null;
                            position: number;
                            published: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedAnticheatFlags: {
        parameters: {
            query?: {
                nickname?: string;
                check?: string;
                server?: string;
                before?: string;
                limit?: string | number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number | string;
                            uuid: string;
                            nickname: string;
                            check_name: string;
                            violations: number;
                            setback_vl: number;
                            server: string;
                            suppressed: number;
                            created_at: string | (Record<string, never> | string | number);
                        }[];
                    };
                };
            };
        };
    };
    getPrivatedAnticheatSummary: {
        parameters: {
            query?: {
                hours?: string | number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            check_name: string;
                            server: string;
                            total: number | string;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedAnticheatAction: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    target: string;
                    /**
                     * @default kick
                     * @enum {string}
                     */
                    action: "kick" | "ban" | "exempt";
                    server?: string;
                    reason?: string;
                };
                "application/x-www-form-urlencoded": {
                    target: string;
                    /**
                     * @default kick
                     * @enum {string}
                     */
                    action: "kick" | "ban" | "exempt";
                    server?: string;
                    reason?: string;
                };
                "multipart/form-data": {
                    target: string;
                    /**
                     * @default kick
                     * @enum {string}
                     */
                    action: "kick" | "ban" | "exempt";
                    server?: string;
                    reason?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ok: boolean;
                        };
                    };
                };
            };
        };
    };
    getPrivatedTasksList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            description: string;
                            action_type: string;
                            action_value: (string | null) | null;
                            reward_currency: string;
                            reward_value: number;
                            /** Format: date-time */
                            created_at: string;
                            expires: (string | null) | null;
                        }[];
                    };
                };
            };
        };
    };
    postPrivatedTasksCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    title: string;
                    description: string;
                    /**
                     * @default link
                     * @enum {string}
                     */
                    action_type: "link";
                    action_value?: (string | null) | null;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    reward_currency: "BELKOIN" | "CHARISM";
                    reward_value: number;
                    expires?: ((string | (Record<string, never> | string | number)) | null) | null;
                };
                "application/x-www-form-urlencoded": {
                    title: string;
                    description: string;
                    /**
                     * @default link
                     * @enum {string}
                     */
                    action_type: "link";
                    action_value?: (string | null) | null;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    reward_currency: "BELKOIN" | "CHARISM";
                    reward_value: number;
                    expires?: ((string | (Record<string, never> | string | number)) | null) | null;
                };
                "multipart/form-data": {
                    title: string;
                    description: string;
                    /**
                     * @default link
                     * @enum {string}
                     */
                    action_type: "link";
                    action_value?: (string | null) | null;
                    /**
                     * @default BELKOIN
                     * @enum {string}
                     */
                    reward_currency: "BELKOIN" | "CHARISM";
                    reward_value: number;
                    expires?: ((string | (Record<string, never> | string | number)) | null) | null;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            description: string;
                            action_type: string;
                            action_value: (string | null) | null;
                            reward_currency: string;
                            reward_value: number;
                            /** Format: date-time */
                            created_at: string;
                            expires: (string | null) | null;
                        };
                    };
                };
            };
        };
    };
    postPrivatedTasksByIdEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description" | "action_type" | "action_value" | "reward_currency" | "reward_value" | "expires";
                    value: string | number | null;
                }[];
                "application/x-www-form-urlencoded": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description" | "action_type" | "action_value" | "reward_currency" | "reward_value" | "expires";
                    value: string | number | null;
                }[];
                "multipart/form-data": {
                    /**
                     * @default title
                     * @enum {string}
                     */
                    field: "title" | "description" | "action_type" | "action_value" | "reward_currency" | "reward_value" | "expires";
                    value: string | number | null;
                }[];
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            description: string;
                            action_type: string;
                            action_value: (string | null) | null;
                            reward_currency: string;
                            reward_value: number;
                            /** Format: date-time */
                            created_at: string;
                            expires: (string | null) | null;
                        };
                    };
                };
            };
        };
    };
    deletePrivatedTasksById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
        };
    };
    postPrivatedApiKeysCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    duration?: string | number;
                    description?: string;
                };
                "application/x-www-form-urlencoded": {
                    duration?: string | number;
                    description?: string;
                };
                "multipart/form-data": {
                    duration?: string | number;
                    description?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            description: (string | null) | null;
                            duration: (number | null) | null;
                            /** Format: date-time */
                            created_at: string;
                            rawKey: string;
                            key: string;
                        };
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedApiKeysList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            description: (string | null) | null;
                            duration: (number | null) | null;
                            /** Format: date-time */
                            created_at: string;
                        }[];
                    };
                };
            };
        };
    };
    deletePrivatedApiKeysById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedPermissionsListAll: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            /** @enum {string} */
                            name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            namespace: string;
                            titleKey: string;
                            dangerous: boolean;
                            order: number;
                        }[];
                    };
                };
            };
        };
    };
    getPrivatedPermissionsListById: {
        parameters: {
            query: {
                type: "accessed" | "restricted" | "all";
            };
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            permission_id: number;
                            id: number;
                            /** @enum {string} */
                            name: "config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control";
                            role_id: number;
                        }[];
                    };
                };
            };
        };
    };
    getPrivatedOptionsList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            value: boolean;
                            title: string;
                        }[];
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postPrivatedOptionsByNameEdit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                name: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    value: boolean;
                };
                "application/x-www-form-urlencoded": {
                    value: boolean;
                };
                "multipart/form-data": {
                    value: boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            value: boolean;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default OPTION_NOT_FOUND
                         * @enum {string}
                         */
                        error: "OPTION_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPrivatedVolumeBucketsList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            creationDate: string;
                            available: boolean;
                        }[];
                    };
                };
            };
        };
    };
    getPrivatedVolumeBucketsByBucket: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                bucket: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            policy?: Record<string, never>;
                            lifecycle?: Record<string, never>;
                            tagging?: Record<string, never>;
                            versioning?: Record<string, never>;
                            notification?: Record<string, never>;
                        };
                    };
                };
            };
        };
    };
    getPrivatedVolumeBucketsByBucketList: {
        parameters: {
            query?: {
                folder?: string;
                delimiter?: string;
                continuationToken?: string;
            };
            header?: never;
            path: {
                bucket: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            contents?: {
                                checksumAlgorithm?: "CRC32" | "CRC32C" | "SHA1" | "SHA256" | "CRC64NVME";
                                checksumType?: "COMPOSITE" | "FULL_OBJECT";
                                eTag?: string;
                                key: string;
                                lastModified?: string;
                                owner?: {
                                    id?: string;
                                    displayName?: string;
                                };
                                restoreStatus?: {
                                    isRestoreInProgress?: boolean;
                                    restoreExpiryDate?: string;
                                };
                                size?: number;
                                storageClass?: "STANDARD" | "REDUCED_REDUNDANCY" | "GLACIER" | "STANDARD_IA" | "ONEZONE_IA" | "INTELLIGENT_TIERING" | "DEEP_ARCHIVE" | "OUTPOSTS" | "GLACIER_IR" | "SNOW" | "EXPRESS_ONEZONE";
                            }[];
                            commonPrefixes?: {
                                prefix: string;
                            }[];
                            continuationToken?: string;
                            delimiter?: string;
                            /** @constant */
                            encodingType?: "url";
                            isTruncated?: boolean;
                            keyCount?: number;
                            maxKeys?: number;
                            name?: string;
                            nextContinuationToken?: string;
                            prefix?: string;
                            startAfter?: string;
                        } | null) | null;
                    };
                };
            };
        };
    };
    getPrivatedVolumeBucketsByBucketPresign: {
        parameters: {
            query: {
                key: string;
            };
            header?: never;
            path: {
                bucket: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            url: string;
                        };
                    };
                };
            };
        };
    };
    getPrivatedMetricsPlayers: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
                server?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            online: {
                                total: number;
                                byServer: {
                                    server: string | null;
                                    online: number;
                                }[];
                            };
                            servers: string[];
                            series: {
                                at: string;
                                joins: number;
                                quits: number;
                                unique: number;
                            }[];
                            totals: {
                                joins: number;
                                quits: number;
                                unique: number;
                                peakOnline: number;
                            };
                            range: {
                                from: string;
                                to: string;
                                server: string | null;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPrivatedMetricsPlayersStream: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getPrivatedPanelManifest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            groups: {
                                key: string;
                                titleKey: string;
                                links: {
                                    titleKey: string;
                                    path: string;
                                    iconKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                    hasTabs?: boolean;
                                }[];
                            }[];
                            tabs: {
                                config: {
                                    value: string;
                                    titleKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                }[];
                                analytics: {
                                    value: string;
                                    titleKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                }[];
                                content: {
                                    value: string;
                                    titleKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                }[];
                                economy: {
                                    value: string;
                                    titleKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                }[];
                                legal: {
                                    value: string;
                                    titleKey: string;
                                    permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                }[];
                            };
                            sections: {
                                key: string;
                                parent: string;
                                path: string;
                                titleKey: string;
                                subtitleKey?: string;
                                permissions: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                                actionKey: string;
                            }[];
                            guards: {
                                [key: string]: ("config.panel.read" | "anticheat.read" | "anticheat.act" | "api.keys.control" | "api.keys.list" | "banners.create" | "content.publish" | "content.read" | "content.update" | "banners.delete" | "dictionaries.create" | "dictionaries.delete" | "dictionaries.read" | "dictionaries.update" | "economy.read" | "economy.write" | "events.create" | "events.delete" | "history.read" | "lands.create" | "lands.delete" | "lands.read" | "metrics.read" | "news.create" | "news.delete" | "news.update" | "options.read" | "options.update" | "permissions.read" | "players.auth" | "players.permission.update" | "players.read" | "players.restrict.create" | "players.restrict.delete" | "players.role.update" | "releases.read" | "resourcepack.publish" | "resourcepack.read" | "rules.read" | "rules.update" | "roles.read" | "roles.update" | "servers.read" | "servers.update" | "skins.moderate" | "store.item.create" | "store.item.delete" | "store.item.read" | "store.item.update" | "tasks.create" | "tasks.delete" | "tasks.read" | "tasks.update" | "volume.control")[];
                            };
                        };
                    };
                };
            };
        };
    };
    getServiceCron: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            immediately: boolean;
                            schedule: boolean;
                            allowIsDev?: boolean;
                            scheduledTo: (Record<string, never> | string | number) | string;
                            nextRunAt?: (((Record<string, never> | string | number) | string) | null) | null;
                            lastRunAt?: (((Record<string, never> | string | number) | string) | null) | null;
                            lastOutcome?: (("ran" | "busy" | "failed") | null) | null;
                            lastDurationMs?: (number | null) | null;
                            name: string;
                        }[];
                    };
                };
            };
        };
    };
    getForceInitSkinByNickname: {
        parameters: {
            query: {
                type: "single" | "all";
            };
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getNewsList: {
        parameters: {
            query: {
                asc?: boolean | string;
                endCursor?: string;
                limit: number;
                searchQuery?: string;
                content?: boolean | string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                /** Format: date-time */
                                created_at: string;
                                description: string;
                                imageUrl: string;
                                views: number;
                                creator: {
                                    nickname: string;
                                    avatar: string;
                                };
                                content?: unknown;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getNewsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            title: string;
                            /** Format: date-time */
                            created_at: string;
                            description: string;
                            imageUrl: string;
                            views: number;
                            creator: {
                                nickname: string;
                                avatar: string;
                            };
                            content?: unknown;
                        };
                    };
                };
            };
        };
    };
    getRulesList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            /** Format: date-time */
                            created_at: string;
                            updated_at: (string | null) | null;
                            content: unknown;
                            category: string;
                        }[];
                    };
                };
            };
        };
    };
    getRulesTags: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            title: string;
                            value: string;
                        }[];
                    };
                };
            };
        };
    };
    "getServers-with-map": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            value: string;
                            href: string;
                            img: string;
                        }[];
                    };
                };
            };
        };
    };
    postLauncherSessionTicket: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    server?: (string | null) | null;
                    deviceId?: string;
                    timestamp?: number;
                    nonce?: string;
                    signature?: string;
                };
                "application/x-www-form-urlencoded": {
                    server?: (string | null) | null;
                    deviceId?: string;
                    timestamp?: number;
                    nonce?: string;
                    signature?: string;
                };
                "multipart/form-data": {
                    server?: (string | null) | null;
                    deviceId?: string;
                    timestamp?: number;
                    nonce?: string;
                    signature?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ticket: string;
                            /** Format: date-time */
                            expires_at: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 401 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    postLauncherSessionVerify: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    ticket: string;
                    nickname: string;
                    server?: string;
                };
                "application/x-www-form-urlencoded": {
                    ticket: string;
                    nickname: string;
                    server?: string;
                };
                "multipart/form-data": {
                    ticket: string;
                    nickname: string;
                    server?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            server: (string | null) | null;
                            deviceId: (string | null) | null;
                            publicKey: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getLauncher: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            artifacts: {
                                /**
                                 * @default windows-x86_64
                                 * @enum {string}
                                 */
                                platform: "windows-x86_64" | "darwin-aarch64";
                                url: (string | null) | null;
                            }[];
                        };
                    };
                };
            };
        };
    };
    getLauncherByPlatform: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    "getRandom-fact": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: (string | null) | null;
                    };
                };
            };
        };
    };
    getBannerList: {
        parameters: {
            query?: {
                asc?: boolean | string;
                endCursor?: string;
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                description: string | null;
                                href: {
                                    title: string;
                                    value: string;
                                };
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getBannerLatest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            id: number;
                            title: string;
                            description: string | null;
                            href: {
                                title: string;
                                value: string;
                            };
                        } | null) | null;
                    };
                };
            };
        };
    };
    getBannerById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            id: number;
                            title: string;
                            description: string | null;
                            href: {
                                title: string;
                                value: string;
                            };
                        } | null) | null;
                    };
                };
            };
        };
    };
    postBannerViewById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            banner_id: (number | null) | null;
                            id: number;
                            nickname: string;
                        };
                    };
                };
            };
        };
    };
    getWikiCategories: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            [key: string]: {
                                title: string;
                                nodes: {
                                    title: string;
                                    value: string;
                                }[];
                            };
                        };
                    };
                };
            };
        };
    };
    getWikiCategoryByName: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                name: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            category: string;
                            content: unknown;
                            id: number;
                            updated_at: ((Record<string, never> | string | number) | null) | null;
                            title: string;
                        } | null) | null;
                    };
                };
            };
        };
    };
    getWikiAccess: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            canEdit: boolean;
                            id: (string | null) | null;
                            name: (string | null) | null;
                            nickname: (string | null) | null;
                        };
                    };
                };
            };
        };
    };
    getMiscCurrencies: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            [key: string]: {
                                img: string;
                                symbol: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getMiscSocials: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            title: string;
                            value: string;
                            img: string;
                            color: string;
                            href: string;
                        }[];
                    };
                };
            };
        };
    };
    getMiscById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_FOUND
                         * @enum {string}
                         */
                        error: "NOT_FOUND";
                    };
                };
            };
        };
    };
    getAvatarsByFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                file: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getStaticManifest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getReleasesDownloadByPlatform: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getReleasesByChannelByVersionByPlatformByFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                channel: string;
                version: string;
                platform: string;
                file: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getYggdrasil: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postYggdrasilAuthserverAuthenticate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postYggdrasilAuthserverRefresh: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    accessToken: string;
                    clientToken?: string;
                };
                "application/x-www-form-urlencoded": {
                    accessToken: string;
                    clientToken?: string;
                };
                "multipart/form-data": {
                    accessToken: string;
                    clientToken?: string;
                };
            };
        };
        responses: never;
    };
    postYggdrasilAuthserverValidate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    accessToken: string;
                    clientToken?: string;
                };
                "application/x-www-form-urlencoded": {
                    accessToken: string;
                    clientToken?: string;
                };
                "multipart/form-data": {
                    accessToken: string;
                    clientToken?: string;
                };
            };
        };
        responses: never;
    };
    postYggdrasilAuthserverInvalidate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    accessToken: string;
                    clientToken?: string;
                };
                "application/x-www-form-urlencoded": {
                    accessToken: string;
                    clientToken?: string;
                };
                "multipart/form-data": {
                    accessToken: string;
                    clientToken?: string;
                };
            };
        };
        responses: never;
    };
    postYggdrasilAuthserverSignout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    username: string;
                    password: string;
                };
                "application/x-www-form-urlencoded": {
                    username: string;
                    password: string;
                };
                "multipart/form-data": {
                    username: string;
                    password: string;
                };
            };
        };
        responses: never;
    };
    postYggdrasilSessionserverSessionMinecraftJoin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    accessToken: string;
                    selectedProfile: string | {
                        id: string;
                        name?: string;
                    };
                    serverId: string;
                };
                "application/x-www-form-urlencoded": {
                    accessToken: string;
                    selectedProfile: string | {
                        id: string;
                        name?: string;
                    };
                    serverId: string;
                };
                "multipart/form-data": {
                    accessToken: string;
                    selectedProfile: string | {
                        id: string;
                        name?: string;
                    };
                    serverId: string;
                };
            };
        };
        responses: never;
    };
    getYggdrasilSessionserverSessionMinecraftHasJoined: {
        parameters: {
            query: {
                username: string;
                serverId: string;
                ip?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getYggdrasilSessionserverSessionMinecraftProfileById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postYggdrasilApiProfilesMinecraft: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": string[];
                "application/x-www-form-urlencoded": string[];
                "multipart/form-data": string[];
            };
        };
        responses: never;
    };
    getSiteContent: {
        parameters: {
            query?: {
                locale?: "ru" | "en";
                pages?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            [key: string]: {
                                page: string;
                                /**
                                 * @default ru
                                 * @enum {string}
                                 */
                                locale: "ru" | "en";
                                content: unknown;
                                version: number;
                                updatedAt: (string | null) | null;
                            };
                        };
                    };
                };
            };
        };
    };
    getSiteContentByPage: {
        parameters: {
            query?: {
                locale?: "ru" | "en";
                draft?: string;
            };
            header?: never;
            path: {
                page: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            page: string;
                            /**
                             * @default ru
                             * @enum {string}
                             */
                            locale: "ru" | "en";
                            content: unknown;
                            version: number;
                            updatedAt: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getSiteGallery: {
        parameters: {
            query?: {
                locale?: "ru" | "en";
                tag?: "nature" | "cities" | "events" | "builds";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            /**
                             * @default nature
                             * @enum {string}
                             */
                            tag: "nature" | "cities" | "events" | "builds";
                            title: (string | null) | null;
                            titleKey: (string | null) | null;
                            src: string;
                            thumb: string;
                            width: (number | null) | null;
                            height: (number | null) | null;
                            createdAt: (string | null) | null;
                        }[];
                        meta: {
                            total: number;
                            hasNextPage: boolean;
                            nextCursor: (string | null) | null;
                            counts: {
                                all: number;
                                nature: number;
                                cities: number;
                                events: number;
                                builds: number;
                            };
                        };
                    };
                };
            };
        };
    };
    getSiteAccess: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: (string | null) | null;
                            canEdit: boolean;
                            canPublish: boolean;
                        };
                    };
                };
            };
        };
    };
    getFaq: {
        parameters: {
            query?: {
                scope?: "home" | "support";
                locale?: "ru" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            scope: string;
                            locale: string;
                            question: string;
                            answer: string;
                            linkLabel: (string | null) | null;
                            linkHref: (string | null) | null;
                            position: number;
                            published: boolean;
                        }[];
                    };
                };
            };
        };
    };
    postAuthLoginBasic: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string & (unknown & unknown);
                    password: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string & (unknown & unknown);
                    password: string;
                };
                "multipart/form-data": {
                    nickname: string & (unknown & unknown);
                    password: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            uuid: string;
                        } | {
                            /** @constant */
                            requires_2fa: true;
                            challenge: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_EXISTS
                         * @enum {string}
                         */
                        error: "NOT_EXISTS" | "PASSWORD_OR_LOGIN_INCORRECT" | "TOKEN_IS_NOT_PROVIDED" | "TOKEN_NOT_FOUND" | "CAP_UNAVAILABLE";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    postAuthLogin2fa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    challenge: string;
                    code: string;
                };
                "application/x-www-form-urlencoded": {
                    challenge: string;
                    code: string;
                };
                "multipart/form-data": {
                    challenge: string;
                    code: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            uuid: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TWO_FACTOR_INVALID
                         * @enum {string}
                         */
                        error: "TWO_FACTOR_INVALID";
                    };
                };
            };
        };
    };
    postAuthLoginQrGenerate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    visitorId: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            token: string;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INVALID_REQUEST
                         * @enum {string}
                         */
                        error: "INVALID_REQUEST";
                    };
                };
            };
        };
    };
    postAuthLoginQrConfirm: {
        parameters: {
            query: {
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default Token is expired or not found
                         * @enum {string}
                         */
                        error: "Token is expired or not found";
                    };
                };
            };
        };
    };
    postAuthLoginQrDecline: {
        parameters: {
            query: {
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default Token is expired or not found
                         * @enum {string}
                         */
                        error: "Token is expired or not found";
                    };
                };
            };
        };
    };
    getAuthLoginQrCallback: {
        parameters: {
            query: {
                token: string;
                e: "verify";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: string;
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default Token is expired or not found
                         * @enum {string}
                         */
                        error: "Token is expired or not found";
                    };
                };
            };
        };
    };
    postAuthLoginQrCreate: {
        parameters: {
            query: {
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default LOGIN_NOT_VERIFIED
                         * @enum {string}
                         */
                        error: "LOGIN_NOT_VERIFIED";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getAuthLoginQrValidate: {
        parameters: {
            query: {
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            browser: string;
                            geo: {
                                city: string;
                                country: string;
                            };
                            timestampz: string | (Record<string, never> | string | number);
                        } | boolean;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postAuthLoginGameGenerate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    visitorId: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            code: string;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INCORRECT_REQUEST
                         * @enum {string}
                         */
                        error: "INCORRECT_REQUEST";
                    };
                };
            };
        };
    };
    postAuthClientLogin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                    password: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                    password: string;
                };
                "multipart/form-data": {
                    nickname: string;
                    password: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            uuid: string;
                            avatar: string;
                            token: string;
                            /** Format: date-time */
                            expires_at: string;
                        } | {
                            /** @constant */
                            requires_2fa: true;
                            challenge: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_EXISTS
                         * @enum {string}
                         */
                        error: "NOT_EXISTS" | "PASSWORD_OR_LOGIN_INCORRECT";
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    postAuthClientLogin2fa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    challenge: string;
                    code: string;
                };
                "application/x-www-form-urlencoded": {
                    challenge: string;
                    code: string;
                };
                "multipart/form-data": {
                    challenge: string;
                    code: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            uuid: string;
                            avatar: string;
                            token: string;
                            /** Format: date-time */
                            expires_at: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TWO_FACTOR_INVALID
                         * @enum {string}
                         */
                        error: "TWO_FACTOR_INVALID";
                    };
                };
            };
        };
    };
    getAuthClientValidate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    patchAuthClientPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    currentPass: string;
                    newPass: string;
                };
                "application/x-www-form-urlencoded": {
                    currentPass: string;
                    newPass: string;
                };
                "multipart/form-data": {
                    currentPass: string;
                    newPass: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default PASSWORD_OR_LOGIN_INCORRECT
                         * @enum {string}
                         */
                        error: "PASSWORD_OR_LOGIN_INCORRECT" | "PASSWORD_IS_UNSAFE";
                    };
                };
            };
            /** @description Response for status 401 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_FOUND
                         * @enum {string}
                         */
                        error: "NOT_FOUND";
                    };
                };
            };
        };
    };
    postAuthClientLogout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    "postAuthInvalidate-session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 401 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postAuthRegister: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    nickname: string;
                    password: string;
                    findout: string;
                };
                "application/x-www-form-urlencoded": {
                    nickname: string;
                    password: string;
                    findout: string;
                };
                "multipart/form-data": {
                    nickname: string;
                    password: string;
                    findout: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default USER_EXISTS
                         * @enum {string}
                         */
                        error: "USER_EXISTS" | "PASSWORD_IS_UNSAFE" | "AUTHORIZATION_DISABLED" | "IP_RESTRICTIONS" | "TOKEN_IS_NOT_PROVIDED" | "TOKEN_NOT_FOUND" | "CAP_UNAVAILABLE";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getAuthLinkCheck: {
        parameters: {
            query: {
                token: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /**
                             * @default invite
                             * @enum {string}
                             */
                            kind: "invite" | "referral";
                            nickname: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 410 */
            410: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postAuthLinkAccept: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                    password: string;
                    nickname?: string;
                    visitorId?: string;
                };
                "application/x-www-form-urlencoded": {
                    token: string;
                    password: string;
                    nickname?: string;
                    visitorId?: string;
                };
                "multipart/form-data": {
                    token: string;
                    password: string;
                    nickname?: string;
                    visitorId?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 410 */
            410: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    "getAuthValidate-session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: boolean;
                    };
                };
            };
        };
    };
    getAuth2faStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            enabled: boolean;
                            backupCodesRemaining: number;
                        };
                    };
                };
            };
        };
    };
    postAuth2faSetup: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    password: string;
                };
                "application/x-www-form-urlencoded": {
                    password: string;
                };
                "multipart/form-data": {
                    password: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            secret: string;
                            otpauth: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default PASSWORD_OR_LOGIN_INCORRECT
                         * @enum {string}
                         */
                        error: "PASSWORD_OR_LOGIN_INCORRECT";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TWO_FACTOR_ALREADY_ENABLED
                         * @enum {string}
                         */
                        error: "TWO_FACTOR_ALREADY_ENABLED";
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    postAuth2faConfirm: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    code: string;
                };
                "application/x-www-form-urlencoded": {
                    code: string;
                };
                "multipart/form-data": {
                    code: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            backupCodes: string[];
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TWO_FACTOR_INVALID
                         * @enum {string}
                         */
                        error: "TWO_FACTOR_INVALID";
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    postAuth2faDisable: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    password: string;
                    code: string;
                };
                "application/x-www-form-urlencoded": {
                    password: string;
                    code: string;
                };
                "multipart/form-data": {
                    password: string;
                    code: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TWO_FACTOR_INVALID
                         * @enum {string}
                         */
                        error: "TWO_FACTOR_INVALID";
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default TOO_MANY_REQUESTS
                         * @enum {string}
                         */
                        error: "TOO_MANY_REQUESTS";
                    };
                };
            };
        };
    };
    getAuthSessionList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            ip: string;
                            /** Format: date-time */
                            created_at: string;
                            id: string;
                            /** Format: date-time */
                            last_seen: string;
                            new_device: boolean;
                            browser: {
                                name: string;
                                version: string;
                            };
                            os: {
                                name?: string;
                                versionName?: string;
                            };
                            platform: {
                                type?: string;
                            };
                        }[];
                    };
                };
            };
        };
    };
    getAuthSessionCurrent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            ip: string;
                            /** Format: date-time */
                            created_at: string;
                            id: string;
                            /** Format: date-time */
                            last_seen: string;
                            new_device: boolean;
                            browser: {
                                name: string;
                                version: string;
                            };
                            os: {
                                name?: string;
                                versionName?: string;
                            };
                            platform: {
                                type?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getAuthSessionHistory: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            nickname: string;
                            ip: string;
                            browser: string;
                            os: string;
                            platform: string;
                            client: string;
                            new_device: boolean;
                            /** Format: date-time */
                            created_at: string;
                        }[];
                    };
                };
            };
        };
    };
    deleteAuthSessionAll: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INSUFFICIENT_PERMISSION_BY_TIME
                         * @enum {string}
                         */
                        error: "INSUFFICIENT_PERMISSION_BY_TIME" | "INSUFFICIENT_PERMISSION_BY_EXISTANCE" | "CANNOT_DELETE_CURRENT";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    deleteAuthSessionById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INSUFFICIENT_PERMISSION_BY_TIME
                         * @enum {string}
                         */
                        error: "INSUFFICIENT_PERMISSION_BY_TIME" | "INSUFFICIENT_PERMISSION_BY_EXISTANCE" | "CANNOT_DELETE_CURRENT";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getAuthDevices: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            deviceId: string;
                            name: string;
                            platform: string;
                            osVersion: (string | null) | null;
                            launcherVersion: (string | null) | null;
                            /**
                             * @default pending
                             * @enum {string}
                             */
                            status: "pending" | "active" | "revoked";
                            createdAt: string;
                            lastSeenAt: (string | null) | null;
                            lastIp: (string | null) | null;
                            approvedAt: (string | null) | null;
                            revokedAt: (string | null) | null;
                        }[];
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postAuthDevicesEnroll: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    deviceId: string;
                    publicKey: string;
                    name: string;
                    platform?: string;
                    osVersion?: string;
                    launcherVersion?: string;
                };
                "application/x-www-form-urlencoded": {
                    /** Format: uuid */
                    deviceId: string;
                    publicKey: string;
                    name: string;
                    platform?: string;
                    osVersion?: string;
                    launcherVersion?: string;
                };
                "multipart/form-data": {
                    /** Format: uuid */
                    deviceId: string;
                    publicKey: string;
                    name: string;
                    platform?: string;
                    osVersion?: string;
                    launcherVersion?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            deviceId: string;
                            name: string;
                            platform: string;
                            osVersion: (string | null) | null;
                            launcherVersion: (string | null) | null;
                            /**
                             * @default pending
                             * @enum {string}
                             */
                            status: "pending" | "active" | "revoked";
                            createdAt: string;
                            lastSeenAt: (string | null) | null;
                            lastIp: (string | null) | null;
                            approvedAt: (string | null) | null;
                            revokedAt: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 401 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    postAuthDevicesByIdApprove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            deviceId: string;
                            name: string;
                            platform: string;
                            osVersion: (string | null) | null;
                            launcherVersion: (string | null) | null;
                            /**
                             * @default pending
                             * @enum {string}
                             */
                            status: "pending" | "active" | "revoked";
                            createdAt: string;
                            lastSeenAt: (string | null) | null;
                            lastIp: (string | null) | null;
                            approvedAt: (string | null) | null;
                            revokedAt: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    deleteAuthDevicesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            deviceId: string;
                            name: string;
                            platform: string;
                            osVersion: (string | null) | null;
                            launcherVersion: (string | null) | null;
                            /**
                             * @default pending
                             * @enum {string}
                             */
                            status: "pending" | "active" | "revoked";
                            createdAt: string;
                            lastSeenAt: (string | null) | null;
                            lastIp: (string | null) | null;
                            approvedAt: (string | null) | null;
                            revokedAt: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            uuid: string;
                            meta: {
                                login_date: Record<string, never> | string | number;
                                reg_date: Record<string, never> | string | number;
                                role: {
                                    id: number;
                                    name: string;
                                };
                                permissions: string[];
                            };
                            avatar: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                    };
                };
            };
        };
    };
    getServerRatingList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getServerRatingByBy: {
        parameters: {
            query: {
                asc?: boolean | string;
                limit: number;
                endCursor?: string;
                server?: string;
            };
            header?: never;
            path: {
                by: "belkoin" | "charism" | "lands" | "lands-members" | "reputation" | "playtime" | "parkour" | "wiki" | "referrals" | "purchases";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                /** @constant */
                                kind: "belkoin";
                                nickname: string;
                                balance: number;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "parkour";
                                player: string;
                                area: (string | null) | null;
                                score: number;
                                gamesplayed: number;
                                nickname: string;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "playtime";
                                nickname: string;
                                avatar: string;
                                total: number;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "reputation";
                                reputation: number;
                                uuid: (string | null) | null;
                                avatar: string;
                                nickname: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "charism";
                                nickname: string;
                                balance: number;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "lands";
                                land: string;
                                ulid: string;
                                chunks_amount: number;
                                name: string;
                                members: {
                                    [key: string]: {
                                        avatar: string;
                                        nickname: string;
                                        chunks: number;
                                    };
                                };
                                blocks: unknown;
                                type: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "lands-members";
                                ulid: string;
                                name: string;
                                members_count: number;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "wiki";
                                nickname: string;
                                revisions: number;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "referrals";
                                nickname: string;
                                referrals: number;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        } | {
                            data: {
                                /** @constant */
                                kind: "purchases";
                                nickname: string;
                                purchases: number;
                                avatar: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerLandsList: {
        parameters: {
            query?: {
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                ulid: string;
                                name: string;
                                title: (string | null) | null;
                                level: number;
                                /** Format: date-time */
                                created_at: string;
                                type: string;
                                stats: {
                                    kills: number;
                                    deaths: number;
                                    wins: number;
                                    defeats: number;
                                    captures: number;
                                };
                                members: {
                                    uuid: string;
                                    nickname: string;
                                    chunks: number;
                                    avatar: string;
                                }[];
                                details: {
                                    banner: (string | null) | null;
                                    gallery: string[];
                                };
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerLandsByUlid: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            area: ({
                                ulid: string;
                                holder: {
                                    roles: unknown[];
                                    trusted: string[];
                                };
                                settings: string[];
                                invites: unknown[];
                                tax: {
                                    current: number;
                                    time: number;
                                    before: number;
                                };
                                banned: unknown[];
                            } | null) | null;
                            /** Format: date-time */
                            created_at: string;
                            details: {
                                banner: (string | null) | null;
                                gallery: string[];
                            };
                            type: string;
                            title: (string | null) | null;
                            name: string;
                            level: number;
                            stats: {
                                kills: number;
                                deaths: number;
                                wins: number;
                                defeats: number;
                                captures: number;
                            };
                            chunks_amount: (number | null) | null;
                            areas_amount: (number | null) | null;
                            ulid: string;
                            members: {
                                nickname: string;
                                uuid: string;
                                role: number;
                                avatar: string;
                            }[];
                            privated: ({
                                spawn: ({
                                    [key: string]: unknown;
                                } | null) | null;
                                balance: number;
                                limits: ({
                                    [key: string]: string | number;
                                } | null) | null;
                            } | null) | null;
                            isOwner: boolean;
                        };
                    };
                };
            };
        };
    };
    patchServerLandsByUlid: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    title: string | null;
                };
                "application/x-www-form-urlencoded": {
                    title: string | null;
                };
                "multipart/form-data": {
                    title: string | null;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            title: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_LAND_OWNER
                         * @enum {string}
                         */
                        error: "NOT_LAND_OWNER";
                    };
                };
            };
        };
    };
    getServerLandsSimilar: {
        parameters: {
            query: {
                variant: "by-player" | "random";
                exclude?: string;
                target?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            data: {
                                ulid: string;
                                type: string;
                                name: string;
                                title: (string | null) | null;
                                members: {
                                    uuid: string;
                                    nickname: string;
                                    chunks: number;
                                    avatar: string;
                                }[];
                                details: {
                                    banner: (string | null) | null;
                                    gallery: string[];
                                };
                                /** Format: date-time */
                                created_at: string;
                            }[];
                            meta: {
                                count: number;
                            };
                        } | null) | null;
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INVALID_VARIANT
                         * @enum {string}
                         */
                        error: "INVALID_VARIANT" | "INVALID_TARGET";
                    };
                };
            };
        };
    };
    postServerLandsByUlidBanner: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            key: string;
                        };
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_LAND_OWNER
                         * @enum {string}
                         */
                        error: "NOT_LAND_OWNER";
                    };
                };
            };
        };
    };
    deleteServerLandsByUlidBanner: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_LAND_OWNER
                         * @enum {string}
                         */
                        error: "NOT_LAND_OWNER";
                    };
                };
            };
        };
    };
    postServerLandsByUlidGallery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    file: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            key: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default GALLERY_LIMIT_REACHED
                         * @enum {string}
                         */
                        error: "GALLERY_LIMIT_REACHED";
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_LAND_OWNER
                         * @enum {string}
                         */
                        error: "NOT_LAND_OWNER";
                    };
                };
            };
        };
    };
    deleteServerLandsByUlidGallery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ulid: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    url: string;
                };
                "application/x-www-form-urlencoded": {
                    url: string;
                };
                "multipart/form-data": {
                    url: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_LAND_OWNER
                         * @enum {string}
                         */
                        error: "NOT_LAND_OWNER";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default GALLERY_IMAGE_NOT_FOUND
                         * @enum {string}
                         */
                        error: "GALLERY_IMAGE_NOT_FOUND";
                    };
                };
            };
        };
    };
    getServerCatalog: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            default: (string | null) | null;
                            servers: {
                                [key: string]: {
                                    id: string;
                                    fullname: string;
                                    fullname_en: string;
                                    available: boolean;
                                    excluded: boolean;
                                    runtime: {
                                        minecraft: string;
                                        loader: string;
                                        loaderVersion: (string | null) | null;
                                        javaMajor: number;
                                    };
                                    content: {
                                        pack: (string | null) | null;
                                    };
                                    clientMod: "required" | "optional";
                                };
                            };
                        };
                    };
                };
            };
        };
    };
    getServerResourcepackMeta: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            version: number;
                            sha1: string;
                            sha256: string;
                            size: number;
                            url: string;
                            stable_url: string;
                            minecraft: string[];
                            pack_format: (number | null) | null;
                            updated_at: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getServerStatus: {
        parameters: {
            query?: {
                q?: "excluded" | "all";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            updatedAt?: string;
                            proxy: {
                                status: string;
                                online: number;
                                max: number;
                                players: string[];
                            };
                            servers: {
                                [key: string]: {
                                    online: number;
                                    fullname: string;
                                    fullname_en?: (string | null) | null;
                                    thumbnail: string;
                                    max: number;
                                    players: string[];
                                    status: string;
                                    available: boolean;
                                    description?: (string | null) | null;
                                    runtime: {
                                        minecraft: string;
                                        loader: string;
                                        loaderVersion: (string | null) | null;
                                        javaMajor: number;
                                    };
                                    content: {
                                        pack: (string | null) | null;
                                    };
                                    default: boolean;
                                    clientMod: "required" | "optional";
                                };
                            };
                        } | null) | null;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getServerEventsList: {
        parameters: {
            query: {
                limit: number;
                type?: "game" | "log" | "system";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: string;
                            type: string;
                            title: string;
                            content: {
                                created_at: string | (Record<string, never> | string | number);
                                description: (string | null) | null;
                                initiator: string;
                            };
                        }[];
                    };
                };
            };
        };
    };
    getServerEventsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            id: string;
                            type: string;
                            title: string;
                            content: {
                                created_at: string | (Record<string, never> | string | number);
                                description: (string | null) | null;
                                initiator: string;
                            };
                        } | null) | null;
                    };
                };
            };
        };
    };
    getServerTaskList: {
        parameters: {
            query?: {
                asc?: boolean | string;
                endCursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                description: string;
                                /** Format: date-time */
                                created_at: string;
                                title: string;
                                expires: string | null | (Record<string, never> | string | number);
                                action_type: string;
                                action_value: (string | null) | null;
                                reward_currency: string;
                                reward_value: number;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerTaskById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            description: string;
                            /** Format: date-time */
                            created_at: string;
                            title: string;
                            expires: string | null | (Record<string, never> | string | number);
                            action_type: string;
                            action_value: (string | null) | null;
                            reward_currency: string;
                            reward_value: number;
                        };
                    };
                };
            };
        };
    };
    postServerSkinUpload: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                    /** @enum {string} */
                    variant: "classic" | "slim";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            url: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 429 */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default RATE_LIMITED
                         * @enum {string}
                         */
                        error: "RATE_LIMITED";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getServerSkinDownloadByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_FOUND
                         * @enum {string}
                         */
                        error: "NOT_FOUND";
                    };
                };
            };
        };
    };
    getServerSkinSet: {
        parameters: {
            query: {
                id: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_FORBIDDEN
                         * @enum {string}
                         */
                        error: "SKIN_FORBIDDEN";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SKIN_NOT_FOUND" | "PLAYER_NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INTERNAL_SERVER_ERROR
                         * @enum {string}
                         */
                        error: "INTERNAL_SERVER_ERROR";
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SERVER_OFFLINE
                         * @enum {string}
                         */
                        error: "SERVER_OFFLINE";
                    };
                };
            };
        };
    };
    putServerSkinCurrent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    skinName: string;
                };
                "application/x-www-form-urlencoded": {
                    skinName: string;
                };
                "multipart/form-data": {
                    skinName: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 403 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_FORBIDDEN
                         * @enum {string}
                         */
                        error: "SKIN_FORBIDDEN";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SKIN_NOT_FOUND" | "PLAYER_NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INTERNAL_SERVER_ERROR
                         * @enum {string}
                         */
                        error: "INTERNAL_SERVER_ERROR";
                    };
                };
            };
            /** @description Response for status 503 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SERVER_OFFLINE
                         * @enum {string}
                         */
                        error: "SERVER_OFFLINE";
                    };
                };
            };
        };
    };
    deleteServerSkinBySkinName: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                skinName: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            removed: number;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SKIN_NOT_FOUND
                         * @enum {string}
                         */
                        error: "SKIN_NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default INTERNAL_SERVER_ERROR
                         * @enum {string}
                         */
                        error: "INTERNAL_SERVER_ERROR";
                    };
                };
            };
        };
    };
    getServerSkinHistoryByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            skin_identifier: string;
                            skin_variant: (string | null) | null;
                            timestamp: number;
                            skin_url: (string | null) | null;
                            skin_head_url: (string | null) | null;
                        }[] | null) | null;
                    };
                };
            };
        };
    };
    getServerReferralsList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            id: number;
                            /** Format: date-time */
                            created_at: string;
                            completed: boolean;
                            referral: {
                                nickname: string;
                                avatar: string;
                            };
                        }[];
                    };
                };
            };
        };
    };
    getServerReferralsMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            used: number;
                            remaining: number;
                            limit: number;
                        };
                    };
                };
            };
        };
    };
    postServerReferralsLink: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            token: string;
                            /** Format: date-time */
                            expires_at: string;
                            used: number;
                            remaining: number;
                            limit: number;
                        };
                    };
                };
            };
            /** @description Response for status 409 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getServerRanks: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            playtimeSeconds: number;
                            ranks: {
                                key: string;
                                title: string;
                                playtimeSeconds: number;
                                earned: boolean;
                                grantedAt: (string | null) | null;
                            }[];
                            next: ({
                                key: string;
                                title: string;
                                playtimeSeconds: number;
                                earned: boolean;
                                grantedAt: (string | null) | null;
                            } | null) | null;
                        };
                    };
                };
            };
        };
    };
    getServerPlayersSearch: {
        parameters: {
            query: {
                q: string;
                group?: "arkhont" | "authentic" | "loyal" | "default" | "dev" | "helper" | "moder" | "testers";
                limit?: string;
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                nickname: string;
                                uuid: string;
                                group: string;
                                avatar: (string | null) | null;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                nextCursor: (string | null) | null;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerPlayerByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            nickname: string;
                            lower_case_nickname: string;
                            uuid: string;
                            group: string;
                            avatar: string;
                            meta: {
                                reg_date: string | (Record<string, never> | string | number);
                                login_date: string | (Record<string, never> | string | number);
                            };
                            rate: {
                                count: number;
                                isRated: boolean;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: null;
                    };
                };
            };
        };
    };
    getServerStatsByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getServerSkillsByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getServerActivityNowByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            /** @constant */
                            type: "online";
                            nickname: string;
                            server: string;
                            issued_date: string;
                        } | {
                            /** @constant */
                            type: "offline";
                            nickname: string;
                            issued_date: (string | null) | null;
                        };
                    };
                };
            };
        };
    };
    getServerActivitySummaryByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            [key: string]: {
                                [key: string]: number;
                            };
                        } | null) | null;
                    };
                };
            };
        };
    };
    getServerActivityDailyByNickname: {
        parameters: {
            query?: {
                days?: string;
            };
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            days: {
                                date: string;
                                minutes: number;
                            }[];
                            totalMinutes: number;
                            activeDays: number;
                        };
                    };
                };
            };
        };
    };
    getServerAchievementsByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            type: string;
                            details: {
                                img: string;
                                title: string;
                                description: string;
                            };
                        }[];
                    };
                };
            };
        };
    };
    getServerAchievementsMeta: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            total: number;
                            achievementsTypes: {
                                key: string;
                                title: string;
                            }[];
                        };
                    };
                };
            };
        };
    };
    getServerLocationByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            world: string;
                            x: number;
                            y: number;
                            z: number;
                            pitch: number;
                            yaw: number;
                            customLocation: (string | null) | null;
                        } | null) | null;
                    };
                };
            };
        };
    };
    "getServerSeems-likeByNickname": {
        parameters: {
            query?: {
                limit?: number;
            };
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                nickname: string;
                                uuid: string;
                                seemsRate: number;
                                avatar: string;
                            }[];
                            meta: {
                                count: number;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerBalance: {
        parameters: {
            query: {
                server: "muffin" | "bisquite";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            CHARISM: number;
                            BELKOIN: number;
                            server: string;
                            available: boolean;
                            purchasable: boolean;
                        };
                    };
                };
            };
        };
    };
    postServerSocialsAdd: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    social: string;
                };
                "application/x-www-form-urlencoded": {
                    social: string;
                };
                "multipart/form-data": {
                    social: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            payload: string;
                            target: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default SOCIAL_REQUEST_EXISTS
                         * @enum {string}
                         */
                        error: "SOCIAL_REQUEST_EXISTS" | "SAVED_SOCIAL_EXISTS" | "SOCIAL_NOT_FOUND";
                    };
                };
            };
        };
    };
    getServerSocialsAddList: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getServerSocialsAddEvents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    deleteServerSocialsBySocial: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                social: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            social: string;
                        };
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_DELETED
                         * @enum {string}
                         */
                        error: "NOT_DELETED";
                    };
                };
            };
        };
    };
    getServerSocialsAvailable: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            title: string;
                            social: string;
                        }[];
                    };
                };
            };
        };
    };
    getServerSocialsListByNickname: {
        parameters: {
            query: {
                variant: "public" | "private";
            };
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            social: string;
                            created_at: (string | null) | null;
                            value: string;
                        }[];
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_ACCESSIBLE
                         * @enum {string}
                         */
                        error: "NOT_ACCESSIBLE";
                    };
                };
            };
        };
    };
    getStoreItemById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            id: number;
                            title: string;
                            description: (string | null) | null;
                            imageUrl: string;
                            type: string;
                            value: string;
                            currency: string;
                            price: number;
                            content: unknown;
                        } | null) | null;
                    };
                };
            };
        };
    };
    getStoreItems: {
        parameters: {
            query: {
                endCursor?: string;
                category?: "all" | "donate" | "event";
                wallet: "CHARISM" | "BELKOIN" | "ALL";
                searchQuery?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                description: (string | null) | null;
                                imageUrl: string;
                                type: string;
                                value: string;
                                currency: string;
                                price: number;
                                content: unknown;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getStoreCartList: {
        parameters: {
            query?: {
                server?: "bisquite" | "muffin";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                description: (string | null) | null;
                                imageUrl: string;
                                price: number;
                                priceSnapshot: number;
                                priceChanged: boolean;
                                recipient: string;
                                selected: boolean;
                                quantity: number;
                                value: string;
                                type: string;
                                currency: string;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                                server: string;
                                available: boolean;
                                purchasable: boolean;
                            };
                        };
                    };
                };
            };
        };
    };
    getStoreCartPrice: {
        parameters: {
            query?: {
                server?: "bisquite" | "muffin";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            CHARISM: number;
                            BELKOIN: number;
                            server: string;
                            available: boolean;
                            purchasable: boolean;
                        };
                    };
                };
            };
        };
    };
    postStoreCartAddById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    recipient: string;
                };
                "application/x-www-form-urlencoded": {
                    recipient: string;
                };
                "multipart/form-data": {
                    recipient: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: number;
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default RECIPIENT_NOT_FOUND
                         * @enum {string}
                         */
                        error: "RECIPIENT_NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default ITEM_NOT_FOUND
                         * @enum {string}
                         */
                        error: "ITEM_NOT_FOUND";
                    };
                };
            };
        };
    };
    deleteStoreCartRemoveById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: number;
                    };
                };
            };
        };
    };
    postStoreCartEditById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default recipient
                     * @enum {string}
                     */
                    key: "recipient" | "selected";
                    value: string | boolean;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default recipient
                     * @enum {string}
                     */
                    key: "recipient" | "selected";
                    value: string | boolean;
                };
                "multipart/form-data": {
                    /**
                     * @default recipient
                     * @enum {string}
                     */
                    key: "recipient" | "selected";
                    value: string | boolean;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: string | boolean;
                    };
                };
            };
        };
    };
    postStoreOrderInternalCreate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default bisquite
                     * @enum {string}
                     */
                    server?: "bisquite" | "muffin";
                    idempotencyKey?: string;
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default bisquite
                     * @enum {string}
                     */
                    server?: "bisquite" | "muffin";
                    idempotencyKey?: string;
                };
                "multipart/form-data": {
                    /**
                     * @default bisquite
                     * @enum {string}
                     */
                    server?: "bisquite" | "muffin";
                    idempotencyKey?: string;
                };
            };
        };
        responses: {
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                        skipped?: {
                            id: number;
                            title: string;
                            recipient: string;
                            /**
                             * @default PERMISSION_ALREADY_PRESENT
                             * @enum {string}
                             */
                            reason: "PERMISSION_ALREADY_PRESENT";
                        }[];
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getStoreOrderInternalList: {
        parameters: {
            query?: {
                sort?: "date" | "amount";
                order?: "asc" | "desc";
                status?: "pending" | "succeeded" | "refunded";
                limit?: string;
                endCursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                unique_id: string;
                                initiator: string;
                                /** Format: date-time */
                                created_at: string;
                                finished_at: (string | null) | null;
                                /**
                                 * @default pending
                                 * @enum {string}
                                 */
                                status: "pending" | "succeeded" | "refunded";
                                price: unknown;
                                items_count: number;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getStoreOrderInternalById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            initiator: string;
                            unique_id: string;
                            /** Format: date-time */
                            created_at: string;
                            finished_at: (string | null) | null;
                            /**
                             * @default pending
                             * @enum {string}
                             */
                            status: "pending" | "succeeded" | "refunded";
                            price: unknown;
                            items: {
                                id: number;
                                store_item_id: number;
                                name: string;
                                recipient: string;
                                delivery_status?: string;
                                revoked_at?: (string | null) | null;
                            }[];
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPaymentsQuote: {
        parameters: {
            query: {
                amountMinor: string | number;
                currency: "RUB";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            amountMinor: number;
                            currency: string;
                            belkoin: number;
                            rate: number;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "RATE_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPaymentsOffersCurrent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            version: string;
                            effectiveFrom: string;
                            textUrl: (string | null) | null;
                        } | null) | null;
                    };
                };
            };
        };
    };
    getPaymentsReturn: {
        parameters: {
            query?: {
                orderId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getPaymentsProviders: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            name: string;
                            currencies: string[];
                            configured: boolean;
                        }[];
                    };
                };
            };
        };
    };
    postPaymentsInvoice: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default fake
                     * @enum {string}
                     */
                    provider: "fake" | "sbp";
                    amountMinor: string | number;
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    currency: "RUB";
                    offerVersion?: string;
                    offerAcceptedAt?: string;
                    receiptContact?: string;
                    /**
                     * @default email
                     * @enum {string}
                     */
                    receiptContactType?: "email" | "phone";
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default fake
                     * @enum {string}
                     */
                    provider: "fake" | "sbp";
                    amountMinor: string | number;
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    currency: "RUB";
                    offerVersion?: string;
                    offerAcceptedAt?: string;
                    receiptContact?: string;
                    /**
                     * @default email
                     * @enum {string}
                     */
                    receiptContactType?: "email" | "phone";
                };
                "multipart/form-data": {
                    /**
                     * @default fake
                     * @enum {string}
                     */
                    provider: "fake" | "sbp";
                    amountMinor: string | number;
                    /**
                     * @default RUB
                     * @enum {string}
                     */
                    currency: "RUB";
                    offerVersion?: string;
                    offerAcceptedAt?: string;
                    receiptContact?: string;
                    /**
                     * @default email
                     * @enum {string}
                     */
                    receiptContactType?: "email" | "phone";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            provider: string;
                            status: string;
                            amountMinor: number;
                            currency: string;
                            belkoin: number;
                            payUrl: (string | null) | null;
                            expiresAt: string;
                            refundedBelkoin?: number;
                            refundStatus?: string;
                            chargebackStatus?: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getPaymentsOrders: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            provider: string;
                            status: string;
                            amountMinor: number;
                            currency: string;
                            belkoin: number;
                            payUrl: (string | null) | null;
                            expiresAt: string;
                            refundedBelkoin?: number;
                            refundStatus?: string;
                            chargebackStatus?: string;
                        }[];
                    };
                };
            };
        };
    };
    getPaymentsOrdersByOrderId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            provider: string;
                            status: string;
                            amountMinor: number;
                            currency: string;
                            belkoin: number;
                            payUrl: (string | null) | null;
                            expiresAt: string;
                            refundedBelkoin?: number;
                            refundStatus?: string;
                            chargebackStatus?: string;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ORDER_NOT_FOUND";
                    };
                };
            };
        };
    };
    postPaymentsOrdersByOrderIdRefund: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    reason: string;
                };
                "application/x-www-form-urlencoded": {
                    reason: string;
                };
                "multipart/form-data": {
                    reason: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            orderId: string;
                            provider: string;
                            status: string;
                            amountMinor: number;
                            currency: string;
                            belkoin: number;
                            payUrl: (string | null) | null;
                            expiresAt: string;
                            refundedBelkoin?: number;
                            refundStatus?: string;
                            chargebackStatus?: string;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "INSUFFICIENT_FUNDS" | "NOTHING_TO_REFUND";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "ORDER_NOT_FOUND";
                    };
                };
            };
        };
    };
    getPaymentsFakeByOrderId: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPaymentsFakeByOrderIdPay: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPaymentsFakeByOrderIdCancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    postPaymentsWebhookByProvider: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: never;
    };
    getRateListByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                initiator: string;
                                /** Format: date-time */
                                created_at: string;
                                avatar: string;
                            }[];
                            meta: {
                                count: number;
                            };
                        };
                    };
                };
            };
        };
    };
    postRateByNickname: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                nickname: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default unrated
                         * @enum {string}
                         */
                        data: "unrated" | "rated";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    getAccountLegal: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ageBand: (string | null) | null;
                            purchasesBlocked: boolean;
                            dailyLimitMinor: (number | null) | null;
                            monthlyLimitMinor: (number | null) | null;
                            consentActive: boolean;
                            consentVersion: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        error: "NOT_FOUND";
                    };
                };
            };
        };
    };
    "putAccountLegalAge-band": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
                "application/x-www-form-urlencoded": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
                "multipart/form-data": {
                    /**
                     * @default <18
                     * @enum {string}
                     */
                    ageBand: "<18" | "18+";
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            ageBand: (string | null) | null;
                            purchasesBlocked: boolean;
                            dailyLimitMinor: (number | null) | null;
                            monthlyLimitMinor: (number | null) | null;
                            consentActive: boolean;
                            consentVersion: (string | null) | null;
                        };
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        error: "INVALID_AGE_BAND" | "ACCOUNT_NOT_FOUND";
                    };
                };
            };
        };
    };
    deleteAccount: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_FOUND
                         * @enum {string}
                         */
                        error: "NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
    patchAccountPassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    currentPass: string;
                    newPass: string;
                };
                "application/x-www-form-urlencoded": {
                    currentPass: string;
                    newPass: string;
                };
                "multipart/form-data": {
                    currentPass: string;
                    newPass: string;
                };
            };
        };
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @constant */
                        data: "OK";
                    };
                };
            };
            /** @description Response for status 400 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default PASSWORD_OR_LOGIN_INCORRECT
                         * @enum {string}
                         */
                        error: "PASSWORD_OR_LOGIN_INCORRECT" | "PASSWORD_IS_UNSAFE";
                    };
                };
            };
            /** @description Response for status 404 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @default NOT_FOUND
                         * @enum {string}
                         */
                        error: "NOT_FOUND";
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
}
