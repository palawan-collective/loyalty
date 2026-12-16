import { DEFAULT_BUSINESS_CONFIG } from '../shared/defaultConfig.ts';
import { buildConfigFromPreset } from '../shared/industryPresets.ts';
import { slugifyVenueName } from '../shared/urlParser.ts';
import type {
  AppDatabaseState,
  BusinessConfig,
  IndustryType,
  MemberPass,
  Order,
  OrderItem,
  PointLedgerEntry,
  RedemptionRecord,
  Suggestion,
} from '../shared/types.ts';
import {
  buildErc721Metadata,
  createVoucherCode,
  deriveMemberIdentity,
  isBirthdayMonth,
} from './crypto.ts';
import type { StorageAdapter } from './storage.ts';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

async function parseJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

function mergeWithDefaultConfig(rawConfig: BusinessConfig): BusinessConfig {
  return {
    ...DEFAULT_BUSINESS_CONFIG,
    ...rawConfig,
    contacts: {
      phone: '',
      whatsapp: '',
      viber: '',
      email: '',
      websiteUrl: '',
      bookingUrl: '',
      mapShareUrl: '',
      ...(rawConfig.contacts || {}),
    },
    layout: {
      ...DEFAULT_BUSINESS_CONFIG.layout,
      ...(rawConfig.layout || {}),
    },
    currency: {
      ...DEFAULT_BUSINESS_CONFIG.currency,
      ...(rawConfig.currency || {}),
      ratesInPhp: {
        ...DEFAULT_BUSINESS_CONFIG.currency.ratesInPhp,
        ...(rawConfig.currency?.ratesInPhp || {}),
      },
    },
  };
}

export async function handleApiRequest(request: Request, storage: StorageAdapter): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const venueSlug =
    url.searchParams.get('venue')?.trim() ||
    request.headers.get('x-venue-slug')?.trim() ||
    undefined;

  try {
    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      return jsonResponse({ ok: true, mode: 'open-source-edge' });
    }

    // Multi-Tenant Workspace Directory & Provisioning
    if (method === 'GET' && pathname === '/api/tenants') {
      const tenants = await storage.listTenants();
      return jsonResponse(tenants);
    }

    if (method === 'POST' && pathname === '/api/tenants') {
      const body = await parseJsonBody<{
        slug?: string;
        config?: Partial<BusinessConfig>;
        industryType?: IndustryType;
        name?: string;
        location?: string;
        makeActive?: boolean;
      }>(request);

      const rawName = body?.config?.name?.trim() || body?.name?.trim() || '';
      if (!rawName || rawName.length < 2) {
        return errorResponse('Business name is required (at least 2 characters).');
      }

      const desiredSlug = slugifyVenueName(body?.slug || body?.config?.id || rawName);
      const basePreset = buildConfigFromPreset({
        slug: desiredSlug,
        name: rawName,
        location: body?.config?.location || body?.location || 'Palawan, Philippines',
        industryType: body?.config?.industryType || body?.industryType || 'cafe_restaurant',
      });

      const mergedConfig: BusinessConfig = {
        ...basePreset,
        ...(body?.config || {}),
        name: rawName,
        contacts: {
          ...basePreset.contacts!,
          ...(body?.config?.contacts || {}),
        },
        socialLinks: {
          ...basePreset.socialLinks,
          ...(body?.config?.socialLinks || {}),
        },
        layout: {
          ...basePreset.layout,
          ...(body?.config?.layout || {}),
        },
        currency: {
          ...basePreset.currency,
          ...(body?.config?.currency || {}),
          ratesInPhp: {
            ...basePreset.currency.ratesInPhp,
            ...(body?.config?.currency?.ratesInPhp || {}),
          },
        },
      };

      const created = await storage.createTenant(
        desiredSlug,
        mergedConfig,
        body?.makeActive !== false
      );
      return jsonResponse(created, 201);
    }

    if (method === 'POST' && pathname === '/api/tenants/import') {
      const body = await parseJsonBody<{ bundle?: AppDatabaseState; slug?: string }>(request);
      if (!body?.bundle?.config?.name) {
        return errorResponse('Invalid client JSON bundle.');
      }
      const imported = await storage.importTenantBundle(body.bundle, body.slug);
      return jsonResponse(imported, 201);
    }

    const tenantActivateMatch = pathname.match(/^\/api\/tenants\/([^/]+)\/activate$/);
    if (method === 'POST' && tenantActivateMatch) {
      const slug = decodeURIComponent(tenantActivateMatch[1]);
      const cfg = await storage.setActiveTenant(slug);
      return jsonResponse(mergeWithDefaultConfig(cfg));
    }

    const tenantDeleteMatch = pathname.match(/^\/api\/tenants\/([^/]+)$/);
    if (method === 'DELETE' && tenantDeleteMatch) {
      const slug = decodeURIComponent(tenantDeleteMatch[1]);
      await storage.deleteTenant(slug);
      return jsonResponse({ ok: true, deletedSlug: slug });
    }

    // Scoped Business Config
    if (method === 'GET' && pathname === '/api/config') {
      const rawConfig = await storage.getConfig(venueSlug);
      return jsonResponse(mergeWithDefaultConfig(rawConfig));
    }

    if (method === 'PUT' && pathname === '/api/config') {
      const body = await parseJsonBody<Partial<BusinessConfig>>(request);
      if (!body || !body.name?.trim()) {
        return errorResponse('Business name is required.');
      }
      const current = await storage.getConfig(venueSlug);
      const mergedBase = mergeWithDefaultConfig(current);
      const updated: BusinessConfig = {
        ...mergedBase,
        ...body,
        contacts: {
          ...mergedBase.contacts!,
          ...(body.contacts || {}),
        },
        layout: {
          ...mergedBase.layout,
          ...(body.layout || {}),
        },
        currency: {
          ...mergedBase.currency,
          ...(body.currency || {}),
          ratesInPhp: {
            ...mergedBase.currency.ratesInPhp,
            ...(body.currency?.ratesInPhp || {}),
          },
        },
        name: body.name.trim(),
        shortMark: (body.shortMark || body.name.slice(0, 2)).trim().toUpperCase().slice(0, 4),
        updatedAt: new Date().toISOString(),
      };
      const saved = await storage.saveConfig(updated, venueSlug);
      return jsonResponse(saved);
    }

    if (method === 'POST' && pathname === '/api/config/reset') {
      const current = await storage.getConfig(venueSlug);
      const fresh =
        current.industryType && current.id !== DEFAULT_BUSINESS_CONFIG.id
          ? buildConfigFromPreset({
              slug: current.id,
              name: current.name,
              location: current.location,
              industryType: current.industryType,
            })
          : {
              ...structuredClone(DEFAULT_BUSINESS_CONFIG),
              id: current.id,
              updatedAt: new Date().toISOString(),
            };
      await storage.saveConfig(fresh, venueSlug);
      return jsonResponse(fresh);
    }

    // Export Open-Source Store (single tenant by ?venue= or entire store by ?scope=all)
    if (method === 'GET' && pathname === '/api/export') {
      const scope = url.searchParams.get('scope');
      if (scope === 'all') {
        const fullStore = await storage.readStore();
        return new Response(JSON.stringify(fullStore, null, 2), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': 'attachment; filename="palawan-all-clients-backup.json"',
          },
        });
      }
      const state = await storage.readState(venueSlug);
      return new Response(JSON.stringify(state, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${state.config.id}-loyalty-backup.json"`,
        },
      });
    }

    // Members list & lookup
    if (method === 'GET' && pathname === '/api/members') {
      const state = await storage.readState(venueSlug);
      return jsonResponse(state.members);
    }

    if (method === 'GET' && pathname === '/api/members/lookup') {
      const q = url.searchParams.get('q') || '';
      if (!q.trim()) {
        return errorResponse('Search query is required.');
      }
      const member = await storage.findMember(q, venueSlug);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }
      const [ledger, redemptions, orders] = await Promise.all([
        storage.listLedger(member.id, venueSlug),
        storage.listRedemptions(member.id, venueSlug),
        storage.listOrders(venueSlug),
      ]);
      return jsonResponse({
        member,
        ledger,
        redemptions,
        orders: orders.filter((o) => o.memberId === member.id),
      });
    }

    // Mint VIP Pass (3-field zero-friction onboarding)
    if (method === 'POST' && pathname === '/api/members/mint') {
      const body = await parseJsonBody<{ fullName?: string; email?: string; birthday?: string }>(
        request
      );
      const fullName = body?.fullName?.trim() || '';
      const email = body?.email?.trim().toLowerCase() || '';
      const birthday = body?.birthday?.trim() || '';

      if (!fullName || fullName.length < 2) {
        return errorResponse('Please enter your full name.');
      }
      if (!email || !email.includes('@')) {
        return errorResponse('Please enter a valid email address.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
        return errorResponse('Please provide your birthday (YYYY-MM-DD).');
      }

      const config = await storage.getConfig(venueSlug);
      const { memberId, walletAddress, tokenId } = await deriveMemberIdentity(config.id, email);
      const existing = await storage.getMemberById(memberId, venueSlug);
      const now = new Date();
      const nowIso = now.toISOString();
      const currentYear = now.getFullYear();
      const birthdayThisMonth = isBirthdayMonth(birthday, now);

      if (existing) {
        let updated = { ...existing, fullName, birthday };
        if (birthdayThisMonth && updated.claimedActions.birthdayBonusYear !== currentYear) {
          const bdayPoints = config.pointRules.birthdayBonus;
          updated.pointsBalance += bdayPoints;
          updated.claimedActions = {
            ...updated.claimedActions,
            birthdayBonusYear: currentYear,
          };
          await storage.appendLedger(
            {
              id: `led_${Date.now()}_bday`,
              memberId: updated.id,
              delta: bdayPoints,
              reason: 'Birthday Month VIP Bonus',
              category: 'birthday',
              createdAt: nowIso,
            },
            venueSlug
          );
        }
        updated.metadataJson = buildErc721Metadata({
          config,
          fullName: updated.fullName,
          tokenId: updated.tokenId,
          pointsBalance: updated.pointsBalance,
        });
        await storage.upsertMember(updated, venueSlug);
        const [ledger, redemptions, orders] = await Promise.all([
          storage.listLedger(updated.id, venueSlug),
          storage.listRedemptions(updated.id, venueSlug),
          storage.listOrders(venueSlug),
        ]);
        return jsonResponse({
          member: updated,
          ledger,
          redemptions,
          orders: orders.filter((o) => o.memberId === updated.id),
          isReturning: true,
        });
      }

      const welcomePoints = config.pointRules.welcome;
      const bdayBonus = birthdayThisMonth ? config.pointRules.birthdayBonus : 0;
      const totalInitialPoints = welcomePoints + bdayBonus;

      const newMember: MemberPass = {
        id: memberId,
        tokenId,
        walletAddress,
        fullName,
        email,
        birthday,
        pointsBalance: totalInitialPoints,
        claimedActions: {
          googleReview: false,
          instagram: false,
          facebook: false,
          tiktok: false,
          birthdayBonusYear: birthdayThisMonth ? currentYear : null,
        },
        metadataJson: buildErc721Metadata({
          config,
          fullName,
          tokenId,
          pointsBalance: totalInitialPoints,
        }),
        createdAt: nowIso,
      };

      await storage.upsertMember(newMember, venueSlug);
      await storage.appendLedger(
        {
          id: `led_${Date.now()}_welcome`,
          memberId: newMember.id,
          delta: welcomePoints,
          reason: 'Welcome Pass Mint Bonus',
          category: 'welcome',
          createdAt: nowIso,
        },
        venueSlug
      );

      if (bdayBonus > 0) {
        await storage.appendLedger(
          {
            id: `led_${Date.now()}_bday`,
            memberId: newMember.id,
            delta: bdayBonus,
            reason: 'Birthday Month VIP Bonus',
            category: 'birthday',
            createdAt: nowIso,
          },
          venueSlug
        );
      }

      const ledger = await storage.listLedger(newMember.id, venueSlug);
      return jsonResponse(
        {
          member: newMember,
          ledger,
          redemptions: [],
          orders: [],
          isReturning: false,
        },
        201
      );
    }

    // Member detail / claim / redeem / staff award
    const memberDetailMatch = pathname.match(/^\/api\/members\/([^/]+)$/);
    if (method === 'GET' && memberDetailMatch) {
      const memberId = decodeURIComponent(memberDetailMatch[1]);
      const member = await storage.getMemberById(memberId, venueSlug);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }
      const [ledger, redemptions, orders] = await Promise.all([
        storage.listLedger(member.id, venueSlug),
        storage.listRedemptions(member.id, venueSlug),
        storage.listOrders(venueSlug),
      ]);
      return jsonResponse({
        member,
        ledger,
        redemptions,
        orders: orders.filter((o) => o.memberId === member.id),
      });
    }

    const memberClaimMatch = pathname.match(/^\/api\/members\/([^/]+)\/claim$/);
    if (method === 'POST' && memberClaimMatch) {
      const memberId = decodeURIComponent(memberClaimMatch[1]);
      const body = await parseJsonBody<{
        action?: 'googleReview' | 'instagram' | 'facebook' | 'tiktok';
        rating?: number;
        comment?: string;
      }>(request);
      const action = body?.action;
      if (!action || !['googleReview', 'instagram', 'facebook', 'tiktok'].includes(action)) {
        return errorResponse('Invalid claim action.');
      }

      const member = await storage.getMemberById(memberId, venueSlug);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }
      if (member.claimedActions[action]) {
        return errorResponse('This action has already been claimed on your pass.', 409);
      }

      const config = await storage.getConfig(venueSlug);
      const delta =
        action === 'googleReview' ? config.pointRules.googleReview : config.pointRules.socialFollow;
      const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating) || 5)));
      const cleanComment = body?.comment?.trim();
      const googleReason = cleanComment
        ? `Google Business Review (${rating}★) — "${cleanComment.slice(0, 48)}${cleanComment.length > 48 ? '...' : ''}"`
        : `Google Business Profile Review (${rating}★)`;

      const labelMap: Record<typeof action, string> = {
        googleReview: googleReason,
        instagram: 'Instagram Follow Bonus',
        facebook: 'Facebook Follow Bonus',
        tiktok: 'TikTok Follow Bonus',
      };

      const updated: MemberPass = {
        ...member,
        pointsBalance: member.pointsBalance + delta,
        claimedActions: {
          ...member.claimedActions,
          [action]: true,
        },
      };
      updated.metadataJson = buildErc721Metadata({
        config,
        fullName: updated.fullName,
        tokenId: updated.tokenId,
        pointsBalance: updated.pointsBalance,
      });

      const entry: PointLedgerEntry = {
        id: `led_${Date.now()}_${action}`,
        memberId: updated.id,
        delta,
        reason: labelMap[action],
        category: action === 'googleReview' ? 'google_review' : 'social',
        createdAt: new Date().toISOString(),
      };

      await storage.upsertMember(updated, venueSlug);
      await storage.appendLedger(entry, venueSlug);
      const ledger = await storage.listLedger(updated.id, venueSlug);
      return jsonResponse({ member: updated, ledger, awarded: delta });
    }

    const memberRedeemMatch = pathname.match(/^\/api\/members\/([^/]+)\/redeem$/);
    if (method === 'POST' && memberRedeemMatch) {
      const memberId = decodeURIComponent(memberRedeemMatch[1]);
      const body = await parseJsonBody<{ rewardId?: string }>(request);
      const rewardId = body?.rewardId;
      if (!rewardId) {
        return errorResponse('Reward ID is required.');
      }

      const [member, config] = await Promise.all([
        storage.getMemberById(memberId, venueSlug),
        storage.getConfig(venueSlug),
      ]);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }

      const reward = config.rewardsCatalog.find((r) => r.id === rewardId && r.available);
      if (!reward) {
        return errorResponse('Selected reward is unavailable.', 404);
      }
      if (member.pointsBalance < reward.pointsCost) {
        return errorResponse(
          `You need ${reward.pointsCost - member.pointsBalance} more points to redeem this reward.`
        );
      }

      const nowIso = new Date().toISOString();
      const updated: MemberPass = {
        ...member,
        pointsBalance: member.pointsBalance - reward.pointsCost,
      };
      updated.metadataJson = buildErc721Metadata({
        config,
        fullName: updated.fullName,
        tokenId: updated.tokenId,
        pointsBalance: updated.pointsBalance,
      });

      const voucherCode = createVoucherCode('VIP');
      const redemption: RedemptionRecord = {
        id: `red_${Date.now()}`,
        memberId: updated.id,
        memberName: updated.fullName,
        rewardId: reward.id,
        rewardTitle: reward.title,
        pointsCost: reward.pointsCost,
        voucherCode,
        status: 'active',
        createdAt: nowIso,
      };

      await storage.upsertMember(updated, venueSlug);
      await storage.addRedemption(redemption, venueSlug);
      await storage.appendLedger(
        {
          id: `led_${Date.now()}_redeem`,
          memberId: updated.id,
          delta: -reward.pointsCost,
          reason: `Redeemed: ${reward.title} (${voucherCode})`,
          category: 'redemption',
          referenceId: redemption.id,
          createdAt: nowIso,
        },
        venueSlug
      );

      const [ledger, redemptions] = await Promise.all([
        storage.listLedger(updated.id, venueSlug),
        storage.listRedemptions(updated.id, venueSlug),
      ]);
      return jsonResponse({ member: updated, redemption, ledger, redemptions });
    }

    const memberAwardMatch = pathname.match(/^\/api\/members\/([^/]+)\/award$/);
    if (method === 'POST' && memberAwardMatch) {
      const memberId = decodeURIComponent(memberAwardMatch[1]);
      const body = await parseJsonBody<{ delta?: number; reason?: string }>(request);
      const delta = Number(body?.delta);
      const reason = body?.reason?.trim() || 'In-Store Counter Award';

      if (!Number.isFinite(delta) || delta === 0) {
        return errorResponse('Point adjustment must be a non-zero number.');
      }

      const [member, config] = await Promise.all([
        storage.getMemberById(memberId, venueSlug),
        storage.getConfig(venueSlug),
      ]);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }

      const nextBalance = Math.max(0, member.pointsBalance + Math.round(delta));
      const updated: MemberPass = {
        ...member,
        pointsBalance: nextBalance,
      };
      updated.metadataJson = buildErc721Metadata({
        config,
        fullName: updated.fullName,
        tokenId: updated.tokenId,
        pointsBalance: updated.pointsBalance,
      });

      await storage.upsertMember(updated, venueSlug);
      await storage.appendLedger(
        {
          id: `led_${Date.now()}_staff`,
          memberId: updated.id,
          delta: Math.round(delta),
          reason,
          category: 'staff_award',
          createdAt: new Date().toISOString(),
        },
        venueSlug
      );

      const ledger = await storage.listLedger(updated.id, venueSlug);
      return jsonResponse({ member: updated, ledger });
    }

    // Orders & Multi-Rail Payment Verification
    if (method === 'GET' && pathname === '/api/orders') {
      const orders = await storage.listOrders(venueSlug);
      return jsonResponse(orders);
    }

    if (method === 'POST' && pathname === '/api/orders') {
      const body = await parseJsonBody<{
        memberId?: string;
        tableNumber?: string;
        items?: Array<{ menuItemId: string; quantity: number }>;
        paymentRailId?: string;
        paymentReference?: string;
        currencyViewed?: string;
        receiptImage?: string;
        notes?: string;
      }>(request);

      if (!body?.memberId) {
        return errorResponse('Member pass ID is required to place an order.');
      }
      if (!body.items || body.items.length === 0) {
        return errorResponse('Your order cart is empty.');
      }
      if (!body.paymentRailId) {
        return errorResponse('Please select a payment rail.');
      }
      if (!body.paymentReference?.trim() && !body.receiptImage) {
        return errorResponse('Enter your payment reference number or attach a receipt screenshot.');
      }

      const [member, config] = await Promise.all([
        storage.getMemberById(body.memberId, venueSlug),
        storage.getConfig(venueSlug),
      ]);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }

      const rail = config.paymentRails.find((r) => r.id === body.paymentRailId);
      if (!rail) {
        return errorResponse('Selected payment rail not found.');
      }

      const resolvedItems: OrderItem[] = [];
      let totalPhp = 0;
      let pointsEarned = 0;

      for (const reqItem of body.items) {
        const menuItem = config.menuItems.find((m) => m.id === reqItem.menuItemId && m.available);
        const qty = Math.max(1, Math.min(99, Math.floor(Number(reqItem.quantity) || 1)));
        if (!menuItem) continue;
        resolvedItems.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          pricePhp: menuItem.pricePhp,
          pointsEarned: menuItem.pointsEarned,
          quantity: qty,
        });
        totalPhp += menuItem.pricePhp * qty;
        pointsEarned += menuItem.pointsEarned * qty;
      }

      if (resolvedItems.length === 0) {
        return errorResponse('No valid items found in cart.');
      }

      const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
      const newOrder: Order = {
        id: orderId,
        memberId: member.id,
        memberName: member.fullName,
        tableNumber: body.tableNumber?.trim() || 'Station 01',
        items: resolvedItems,
        totalPhp,
        currencyViewed:
          (body.currencyViewed as Order['currencyViewed']) ||
          config.currency?.defaultCurrency ||
          'PHP',
        pointsEarned,
        paymentRailId: rail.id,
        paymentRailLabel: rail.label,
        paymentReference: body.paymentReference?.trim() || 'RECEIPT-UPLOADED',
        receiptImage: body.receiptImage,
        notes: body.notes?.trim() || '',
        status: 'pending_verification',
        createdAt: new Date().toISOString(),
      };

      await storage.upsertOrder(newOrder, venueSlug);
      return jsonResponse(newOrder, 201);
    }

    const orderVerifyMatch = pathname.match(/^\/api\/orders\/([^/]+)\/verify$/);
    if (method === 'POST' && orderVerifyMatch) {
      const orderId = decodeURIComponent(orderVerifyMatch[1]);
      const order = await storage.getOrderById(orderId, venueSlug);
      if (!order) {
        return errorResponse('Order not found.', 404);
      }
      if (order.status === 'verified') {
        return jsonResponse({ order, alreadyVerified: true });
      }

      const [member, config] = await Promise.all([
        storage.getMemberById(order.memberId, venueSlug),
        storage.getConfig(venueSlug),
      ]);

      const nowIso = new Date().toISOString();
      const verifiedOrder: Order = {
        ...order,
        status: 'verified',
        verifiedAt: nowIso,
      };
      await storage.upsertOrder(verifiedOrder, venueSlug);

      let updatedMember: MemberPass | null = member;
      if (member) {
        updatedMember = {
          ...member,
          pointsBalance: member.pointsBalance + order.pointsEarned,
        };
        updatedMember.metadataJson = buildErc721Metadata({
          config,
          fullName: updatedMember.fullName,
          tokenId: updatedMember.tokenId,
          pointsBalance: updatedMember.pointsBalance,
        });
        await storage.upsertMember(updatedMember, venueSlug);
        await storage.appendLedger(
          {
            id: `led_${Date.now()}_${order.id}`,
            memberId: member.id,
            delta: order.pointsEarned,
            reason: `Verified Order ${order.id} (${order.paymentRailLabel})`,
            category: 'menu_order',
            referenceId: order.id,
            createdAt: nowIso,
          },
          venueSlug
        );
      }

      return jsonResponse({ order: verifiedOrder, member: updatedMember });
    }

    const orderRejectMatch = pathname.match(/^\/api\/orders\/([^/]+)\/reject$/);
    if (method === 'POST' && orderRejectMatch) {
      const orderId = decodeURIComponent(orderRejectMatch[1]);
      const order = await storage.getOrderById(orderId, venueSlug);
      if (!order) {
        return errorResponse('Order not found.', 404);
      }
      const rejectedOrder: Order = {
        ...order,
        status: 'rejected',
      };
      await storage.upsertOrder(rejectedOrder, venueSlug);
      return jsonResponse({ order: rejectedOrder });
    }

    // Suggestions Inbox (+25 instant points)
    if (method === 'GET' && pathname === '/api/suggestions') {
      const suggestions = await storage.listSuggestions(venueSlug);
      return jsonResponse(suggestions);
    }

    if (method === 'POST' && pathname === '/api/suggestions') {
      const body = await parseJsonBody<{ memberId?: string; message?: string }>(request);
      const message = body?.message?.trim() || '';
      if (!body?.memberId) {
        return errorResponse('Member pass ID is required.');
      }
      if (message.length < 3) {
        return errorResponse('Please write a short suggestion before submitting.');
      }

      const [member, config] = await Promise.all([
        storage.getMemberById(body.memberId, venueSlug),
        storage.getConfig(venueSlug),
      ]);
      if (!member) {
        return errorResponse('Member pass not found.', 404);
      }

      const nowIso = new Date().toISOString();
      const pointsAwarded = config.pointRules.suggestion;
      const suggestion: Suggestion = {
        id: `sug_${Date.now()}`,
        memberId: member.id,
        memberName: member.fullName,
        message,
        pointsAwarded,
        createdAt: nowIso,
      };

      const updatedMember: MemberPass = {
        ...member,
        pointsBalance: member.pointsBalance + pointsAwarded,
      };
      updatedMember.metadataJson = buildErc721Metadata({
        config,
        fullName: updatedMember.fullName,
        tokenId: updatedMember.tokenId,
        pointsBalance: updatedMember.pointsBalance,
      });

      await storage.addSuggestion(suggestion, venueSlug);
      await storage.upsertMember(updatedMember, venueSlug);
      await storage.appendLedger(
        {
          id: `led_${Date.now()}_sug`,
          memberId: member.id,
          delta: pointsAwarded,
          reason: 'Direct Suggestion Box Feedback',
          category: 'suggestion',
          referenceId: suggestion.id,
          createdAt: nowIso,
        },
        venueSlug
      );

      const ledger = await storage.listLedger(member.id, venueSlug);
      return jsonResponse({ suggestion, member: updatedMember, ledger }, 201);
    }

    return errorResponse(`Route not found: ${method} ${pathname}`, 404);
  } catch (err) {
    console.error('API Error:', err);
    return errorResponse(err instanceof Error ? err.message : 'Internal server error.', 500);
  }
}
