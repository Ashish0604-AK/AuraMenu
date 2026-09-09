package com.restaurantqr.platform.modules.order.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.restaurantqr.platform.common.ResourceNotFoundException;
import com.restaurantqr.platform.modules.order.dto.OrderRequest;
import com.restaurantqr.platform.modules.order.dto.OrderResponse;
import com.restaurantqr.platform.modules.order.entity.Order;
import com.restaurantqr.platform.modules.order.repository.OrderRepository;
import com.restaurantqr.platform.modules.restaurant.repository.RestaurantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private final OrderRepository      orderRepository;
    private final RestaurantRepository restaurantRepository;
    private final ObjectMapper         objectMapper;

    // ── Guest: Place Order ────────────────────────────────────────────────
    @Transactional
    public OrderResponse placeOrder(OrderRequest request) {
        var restaurant = restaurantRepository
            .findBySlugAndIsDeletedFalse(request.restaurantSlug)
            .orElseThrow(() -> new ResourceNotFoundException(
                "Restaurant not found: " + request.restaurantSlug));

        String itemsJson;
        try {
            itemsJson = objectMapper.writeValueAsString(request.items);
        } catch (Exception e) {
            itemsJson = "[]";
        }

        var order = Order.builder()
            .restaurantId(restaurant.getId())
            .guestPhone(request.guestPhone.trim())
            .tableNumber(request.tableNumber.trim())
            .totalAmount(request.totalAmount)
            .items(itemsJson)
            .notes(request.notes)
            .build();

        order = orderRepository.save(order);
        log.info("Order placed: id={} phone={} restaurant={} table={}",
            order.getId(), order.getGuestPhone(),
            restaurant.getName(), order.getTableNumber());

        return OrderResponse.from(order);
    }

    // ── Guest: Order History ──────────────────────────────────────────────
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrderHistory(String phone, String restaurantSlug) {
        var restaurant = restaurantRepository
            .findBySlugAndIsDeletedFalse(restaurantSlug)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant not found"));

        return orderRepository
            .findByGuestPhoneAndRestaurantIdOrderByPlacedAtDesc(
                phone.trim(), restaurant.getId())
            .stream()
            .map(OrderResponse::from)
            .toList();
    }

    // ── Chef: All orders for restaurant ───────────────────────────────────
    @Transactional(readOnly = true)
    public List<OrderResponse> getRestaurantOrders(Long restaurantId) {
        return orderRepository
            .findByRestaurantIdOrderByPlacedAtDesc(restaurantId)
            .stream()
            .map(OrderResponse::from)
            .toList();
    }

    // ── Chef: Active orders only ──────────────────────────────────────────
    @Transactional(readOnly = true)
    public List<OrderResponse> getActiveOrders(Long restaurantId) {
        return orderRepository
            .findByRestaurantIdAndStatusInOrderByPlacedAtAsc(
                restaurantId,
                List.of(Order.OrderStatus.PENDING, Order.OrderStatus.PREPARING))
            .stream()
            .map(OrderResponse::from)
            .toList();
    }

    // ── Chef: Update order status ─────────────────────────────────────────
    @Transactional
    public OrderResponse updateStatus(Long orderId, String status) {
        var order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException(
                "Order not found: " + orderId));

        order.setStatus(Order.OrderStatus.valueOf(status.toUpperCase()));
        order = orderRepository.save(order);
        log.info("Order {} status updated to {}", orderId, status);
        return OrderResponse.from(order);
    }
}
