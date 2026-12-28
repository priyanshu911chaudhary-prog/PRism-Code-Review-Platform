"use server";
import { rateLimit } from "@/lib/rate-limit";

import {
  repositoryId as idSchema,
  invalidInput,
} from "@/modules/repository/lib/inputs";
import { profilePatch } from "../lib/profile";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import prisma from "@/lib/db";
import { revalidatePath } from "next/cache";
import { disconnect } from "@/modules/repository/lib/connections";
import { disconnectBatch } from "../lib/disconnect";
import { hookRemover } from "@/modules/github/lib/github";

export async function getUserProfile() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const limited = rateLimit(session.user.id, "settingsRead");
    if (limited) return limited;
    const user = await prisma.user.findUnique({
      where: {
        id: session.user.id,
      },
      select: {
        id: true,
        name: true,
        image: true,
        email: true,
        createdAt: true,
      },
    });
    return user;
  } catch (err) {
    console.log(err);
    throw new Error("Failed to fetch user profile");
  }
}

export async function updateUserProfile(data: unknown) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const patch = profilePatch.parse(data);
    const limited = rateLimit(session.user.id, "profile");
    if (limited) return limited;
    const updatedUser = await prisma.user.update({
      where: {
        id: session.user.id,
      },
      data: patch,
      select: {
        id: true,
        name: true,
        email: true,
      },
    });
    revalidatePath("/dashboard/settings", "layout");
    return {
      success: true,
      message: "User profile updated successfully",
      user: updatedUser,
    };
  } catch (err) {
    console.log(err);
    throw new Error("Failed to update user profile");
  }
}

export async function getConnectedRepositories() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const limited = rateLimit(session.user.id, "settingsRead");
    if (limited) return limited;
    const repositories = await prisma.repository.findMany({
      where: { disconnectedAt: null, userId: session.user.id },
      select: {
        id: true,
        name: true,
        owner: true,
        generation: true,
        url: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return repositories;
  } catch (err) {
    console.log(err);
    throw new Error("Could not load connected repositories");
  }
}

export async function disconnectRepository(
  repositoryId: string,
  generation?: number,
) {
  if (
    !idSchema.safeParse(repositoryId).success ||
    (generation !== undefined &&
      (!Number.isSafeInteger(generation) || generation < 1))
  )
    return invalidInput;
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const limited = rateLimit(session.user.id, "disconnect");
    if (limited) return limited;
    await disconnect(
      prisma,
      session.user.id,
      repositoryId,
      await hookRemover(),
      generation ?? 1,
    );
    revalidatePath("/dashboard", "layout");
    revalidatePath("/dashboard/repository", "page");
    return {
      success: true,
      message: "Repository disconnected successfully",
    };
  } catch (err) {
    console.log(err);
    throw new Error("Failed to disconnect repository");
  }
}

export async function disconnectAllRepositories() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }
    const limited = rateLimit(session.user.id, "disconnect");
    if (limited) return limited;
    const { failed } = await disconnectBatch(
      prisma,
      session.user.id,
      await hookRemover(),
    );
    revalidatePath("/dashboard", "layout");
    revalidatePath("/dashboard/repository", "page");
    return {
      success: failed === 0,
      message: failed
        ? failed + " repositories could not be disconnected."
        : "All repositories disconnected successfully",
    };
  } catch (err) {
    console.log(err);
    throw new Error("Failed to disconnect all repositories");
  }
}
