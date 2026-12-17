import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createIdeaHistory,
  deleteIdeaHistory,
  getIdeaHistory,
  updateIdeaHistory,
} from '../api.js';
import { useAuth } from './AuthContext.jsx';
import {
  buildIdeaThread,
  clearGuestHistory,
  makeBriefMessage,
  processChatReply,
  readGuestHistory,
  syncExplodeAnswerToIdea,
  writeGuestHistory,
} from '../lib/ideaHistory.js';
import { buildExplodedModel } from '../components/explode/explodeParts.js';

const HistoryContext = createContext(null);

function sortByNewest(list) {
  return [...list].sort((a, b) => {
    const ta = Date.parse(a?.updatedAt || a?.createdAt || 0) || 0;
    const tb = Date.parse(b?.updatedAt || b?.createdAt || 0) || 0;
    return tb - ta;
  });
}

export function HistoryProvider({ children }) {
  const { authenticated, user, loading: authLoading, hasPermission } = useAuth();
  const [ideas, setIdeas] = useState([]);
  const [activeIdeaId, setActiveIdeaId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ideasRef = useRef(ideas);
  ideasRef.current = ideas;
  const hydratedOwnerRef = useRef(null);

  const canWriteCloud = authenticated && hasPermission('workspace:write');

  // Hydrate history: MongoDB for authenticated users, localStorage for guests.
  // Clear authenticated history from memory on sign-out so private data is never exposed.
  useEffect(() => {
    if (authLoading) return undefined;
    let cancelled = false;
    const ownerKey = authenticated && user?.id ? `user:${user.id}` : 'guest';

    if (hydratedOwnerRef.current === ownerKey) {
      setLoading(false);
      return undefined;
    }
    hydratedOwnerRef.current = ownerKey;

    if (authenticated && user?.id) {
      setLoading(true);
      setError('');
      // Never leave private cloud data in browser storage
      clearGuestHistory();

      getIdeaHistory()
        .then((res) => {
          if (cancelled) return;
          const serverItems = Array.isArray(res?.items) ? sortByNewest(res.items) : [];
          setIdeas(serverItems);
          setActiveIdeaId((prev) =>
            prev && serverItems.some((i) => i.id === prev) ? prev : serverItems[0]?.id || null
          );
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err?.message || 'Could not load your idea history.');
          setIdeas([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      const localItems = sortByNewest(readGuestHistory());
      setIdeas(localItems);
      setActiveIdeaId((prev) =>
        prev && localItems.some((i) => i.id === prev) ? prev : localItems[0]?.id || null
      );
      setError('');
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, authenticated, user?.id]);

  const persistGuestList = useCallback((nextList) => {
    if (!authenticated) {
      writeGuestHistory(nextList);
    }
  }, [authenticated]);

  const upsertIdea = useCallback((nextIdea) => {
    setIdeas((prev) => {
      const without = prev.filter((item) => item.id !== nextIdea.id);
      const nextList = sortByNewest([nextIdea, ...without]);
      persistGuestList(nextList);
      return nextList;
    });
  }, [persistGuestList]);

  /**
   * Records a newly analysed idea (from / Explode or History quick-start) into history.
   * Deduplicates if the exact same promptText was just analysed without answers.
   */
  const recordIdeaFromExplode = useCallback(
    async ({
      promptText,
      rawApiData = null,
      wordAnswers = {},
      baselineAnswers = {},
      selectedTypes = null,
      detectedTypes = [],
      customProjectType = '',
      replies = [],
      citations = {},
      clarityDiff = null,
      existingId = null,
    }) => {
      const cleanPrompt = String(promptText || '').trim();
      if (!cleanPrompt) return null;

      // Reuse an existing matching idea if the caller is re-analysing or updating the active idea
      const existing = existingId
        ? ideasRef.current.find((i) => i.id === existingId)
        : ideasRef.current.find(
            (i) => i.promptText.trim().toLowerCase() === cleanPrompt.toLowerCase()
          );

      if (existing) {
        const nextWordAnswers =
          Object.keys(wordAnswers || {}).length > 0 ? { ...wordAnswers } : (existing.wordAnswers || {});
        const nextBaselineAnswers =
          Object.keys(baselineAnswers || {}).length > 0 ? { ...baselineAnswers } : (existing.baselineAnswers || {});
        const nextSelectedTypes =
          Array.isArray(selectedTypes)
            ? selectedTypes
            : Array.isArray(existing.selectedTypes)
              ? existing.selectedTypes
              : null;
        const nextDetectedTypes =
          Array.isArray(detectedTypes) && detectedTypes.length > 0
            ? detectedTypes
            : Array.isArray(existing.detectedTypes)
              ? existing.detectedTypes
              : [];
        const nextCustomProjectType =
          typeof customProjectType === 'string'
            ? customProjectType.trim()
            : (existing.customProjectType || '');
        const nextRawApiData =
          rawApiData && typeof rawApiData === 'object'
            ? rawApiData
            : (existing.rawApiData || null);
        const nextReplies =
          Array.isArray(replies) && replies.length > 0 ? replies : (existing.replies || []);
        const nextCitations =
          citations && Object.keys(citations).length > 0 ? citations : (existing.citations || {});
        const nextClarityDiff = clarityDiff || existing.clarityDiff || null;

        const nextModel = buildExplodedModel({
          rawText: existing.promptText,
          rawApiData: nextRawApiData,
          wordAnswers: nextWordAnswers,
          baselineAnswers: nextBaselineAnswers,
          selectedTypes: nextSelectedTypes,
          customProjectType: nextCustomProjectType,
          citations: nextCitations,
          replies: nextReplies,
          clarityDiff: nextClarityDiff,
        });

        const updated = {
          ...existing,
          wordAnswers: nextWordAnswers,
          baselineAnswers: nextBaselineAnswers,
          selectedTypes: nextSelectedTypes,
          detectedTypes: nextDetectedTypes,
          customProjectType: nextCustomProjectType,
          rawApiData: nextRawApiData,
          replies: nextReplies,
          citations: nextCitations,
          clarityDiff: nextClarityDiff,
          clarityScore: nextModel.clarityScore,
          counts: {
            objects: nextModel.counts.objects,
            vague: nextModel.counts.vague,
            clear: nextModel.counts.clear,
            missing: nextModel.counts.missing,
          },
          updatedAt: new Date().toISOString(),
        };

        const changed =
          JSON.stringify({
            w: existing.wordAnswers || {},
            b: existing.baselineAnswers || {},
            st: existing.selectedTypes ?? null,
            dt: existing.detectedTypes || [],
            ct: existing.customProjectType || '',
            r: existing.replies || [],
            c: existing.citations || {},
            cd: existing.clarityDiff || null,
            cs: existing.clarityScore,
          }) !==
          JSON.stringify({
            w: updated.wordAnswers,
            b: updated.baselineAnswers,
            st: updated.selectedTypes ?? null,
            dt: updated.detectedTypes,
            ct: updated.customProjectType,
            r: updated.replies,
            c: updated.citations,
            cd: updated.clarityDiff,
            cs: updated.clarityScore,
          });

        setActiveIdeaId(existing.id);
        if (!changed) return existing;

        upsertIdea(updated);
        if (canWriteCloud) {
          try {
            const res = await updateIdeaHistory(updated.id, updated);
            if (res?.item) {
              upsertIdea(res.item);
              return res.item;
            }
          } catch {
            /* keep optimistic local update */
          }
        }
        return updated;
      }

      const built = buildIdeaThread({
        promptText: cleanPrompt,
        rawApiData,
        wordAnswers,
        baselineAnswers,
        selectedTypes,
        detectedTypes,
        customProjectType,
        replies,
        citations,
        clarityDiff,
      });
      if (!built) return null;

      upsertIdea(built);
      setActiveIdeaId(built.id);

      if (canWriteCloud) {
        try {
          const res = await createIdeaHistory(built);
          if (res?.item) {
            upsertIdea(res.item);
            setActiveIdeaId(res.item.id);
            return res.item;
          }
        } catch (err) {
          setError(err?.message || 'Could not sync this idea to your account.');
        }
      }
      return built;
    },
    [canWriteCloud, upsertIdea]
  );

  /**
   * Syncs an answer recorded in the Explode Focus Panel into the active history thread.
   */
  const recordExplodeAnswer = useCallback(
    async ({
      ideaId,
      part,
      answerText,
      wordAnswers,
      baselineAnswers,
      selectedTypes = undefined,
      detectedTypes = undefined,
      customProjectType = undefined,
      replies = undefined,
      citations = undefined,
      clarityDiff = undefined,
      rawApiData = null,
    }) => {
      const targetId = ideaId || activeIdeaId;
      if (!targetId) return null;
      const existing = ideasRef.current.find((i) => i.id === targetId);
      if (!existing) return null;

      const updated = syncExplodeAnswerToIdea(existing, {
        part,
        answerText,
        wordAnswers,
        baselineAnswers,
        selectedTypes,
        detectedTypes,
        customProjectType,
        replies,
        citations,
        clarityDiff,
        rawApiData,
      });
      upsertIdea(updated);

      if (canWriteCloud) {
        try {
          const res = await updateIdeaHistory(updated.id, updated);
          if (res?.item) {
            upsertIdea(res.item);
            return res.item;
          }
        } catch {
          /* keep optimistic local thread */
        }
      }
      return updated;
    },
    [activeIdeaId, canWriteCloud, upsertIdea]
  );

  /**
   * Sends a chat message inside the History Chat UI and persists the updated thread.
   */
  const sendChatMessage = useCallback(
    async (ideaId, replyText, { targetPartId = null } = {}) => {
      const existing = ideasRef.current.find((i) => i.id === ideaId);
      if (!existing) return null;

      const updated = processChatReply({
        idea: existing,
        replyText,
        targetPartId,
      });
      if (!updated) return null;

      upsertIdea(updated);

      if (canWriteCloud) {
        try {
          const res = await updateIdeaHistory(updated.id, updated);
          if (res?.item) {
            upsertIdea(res.item);
            return res.item;
          }
        } catch (err) {
          setError(err?.message || 'Could not save your reply to your account.');
        }
      }
      return updated;
    },
    [canWriteCloud, upsertIdea]
  );

  /**
   * Appends a live Project Brief card directly into the selected chat thread.
   */
  const appendBriefMessage = useCallback(
    async (ideaId) => {
      const existing = ideasRef.current.find((i) => i.id === ideaId);
      if (!existing) return null;
      const model = buildExplodedModel({
        rawText: existing.promptText,
        wordAnswers: existing.wordAnswers || {},
        baselineAnswers: existing.baselineAnswers || {},
        selectedTypes: Array.isArray(existing.selectedTypes) ? existing.selectedTypes : null,
        citations: existing.citations || {},
        replies: Array.isArray(existing.replies) ? existing.replies : [],
        clarityDiff: existing.clarityDiff || null,
      });
      const nowIso = new Date().toISOString();
      const briefMsg = makeBriefMessage(model, nowIso);
      const updated = {
        ...existing,
        clarityScore: model.clarityScore,
        counts: {
          objects: model.counts.objects,
          vague: model.counts.vague,
          clear: model.counts.clear,
          missing: model.counts.missing,
        },
        messages: [...(existing.messages || []), briefMsg].slice(-120),
        updatedAt: nowIso,
      };
      upsertIdea(updated);

      if (canWriteCloud) {
        try {
          const res = await updateIdeaHistory(updated.id, updated);
          if (res?.item) {
            upsertIdea(res.item);
            return res.item;
          }
        } catch {
          /* ignore transient error */
        }
      }
      return updated;
    },
    [canWriteCloud, upsertIdea]
  );

  const removeIdea = useCallback(
    async (ideaId) => {
      if (!ideaId) return false;
      setIdeas((prev) => {
        const nextList = prev.filter((item) => item.id !== ideaId);
        persistGuestList(nextList);
        return nextList;
      });
      setActiveIdeaId((prev) => (prev === ideaId ? null : prev));

      if (canWriteCloud) {
        try {
          await deleteIdeaHistory(ideaId);
        } catch (err) {
          setError(err?.message || 'Could not delete idea from your account.');
          return false;
        }
      }
      return true;
    },
    [canWriteCloud, persistGuestList]
  );

  const refreshHistory = useCallback(async () => {
    if (!authenticated) {
      setIdeas(sortByNewest(readGuestHistory()));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await getIdeaHistory();
      setIdeas(Array.isArray(res?.items) ? sortByNewest(res.items) : []);
    } catch (err) {
      setError(err?.message || 'Could not refresh history.');
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  const value = useMemo(
    () => ({
      ideas,
      activeIdeaId,
      setActiveIdeaId,
      loading,
      error,
      setError,
      recordIdeaFromExplode,
      recordExplodeAnswer,
      sendChatMessage,
      appendBriefMessage,
      removeIdea,
      refreshHistory,
    }),
    [
      ideas,
      activeIdeaId,
      loading,
      error,
      recordIdeaFromExplode,
      recordExplodeAnswer,
      sendChatMessage,
      appendBriefMessage,
      removeIdea,
      refreshHistory,
    ]
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistoryStore() {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistoryStore must be used inside HistoryProvider');
  return ctx;
}
